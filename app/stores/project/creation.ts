import type { Spawned } from "~~/shared/types/conversation/spawn";
import type { Project } from "~~/shared/types/workstream/state";
import type { VoicePick } from "~~/shared/utils/project";
import type { DraftDomain } from "~/utils/project";

export interface ProjectCreated extends Project {
  /** In the order they were sent, with the channels of their teams. */
  domains: { slug: string; teams: string[]; title: string }[];
}

export interface LeadStart {
  /** Its domain's id in the draft. */
  id: string;
  lead: string;
  note: string;
  slug: string;
  state: "failed" | "started" | "starting" | "waiting";
  title: string;
  failure?: string;
  key?: string;
  voice?: VoicePick;
}

export interface Creation {
  leads: LeadStart[];
  project: ProjectCreated;
}

export const $projectCreation = defineStore(() => {
  const np = $newProject();
  const rules = $projectRule();
  const task = $task();
  const chief = $chief();
  const front = $frontProject();
  const made = ref<Creation>();
  const isMaking = ref(false);
  const refusal = ref<string>();

  const isSettled = computed(() => !!made.value?.leads.every(({ state }) => state === "failed" || state === "started"));

  const late = computed(() => (isSettled.value && made.value?.leads.filter(({ state }) => state === "failed")) || []);

  const handoverOf = ({ note, title }: LeadStart): string =>
    `You lead ${title} in ${np.draft.name}${note ? `, which is ${note}` : ""}. The project was set up just now, so read your rules and wait for the first ask.`;

  const startLead = async (lead: LeadStart): Promise<void> => {
    lead.state = "starting";
    lead.failure = undefined;
    const { lead: name, slug, voice } = lead;
    const body = { name, slug, text: handoverOf(lead), ...(voice ? { voice } : {}) };
    const spawned = await $fetch<Spawned>("/api/spawn", { body, method: "POST" }).catch((error: unknown) => {
      lead.failure = capital(failReason(error) ?? "The session failed to start.");
      return undefined;
    });
    lead.state = spawned ? "started" : "failed";
    if (spawned?.key) lead.key = spawned.key;
  };

  const startAll = async (leads: LeadStart[]): Promise<void> => {
    for (const lead of leads) lead.state = "waiting";
    for (const lead of leads) await startLead(lead);
  };

  const post = async (): Promise<ProjectCreated> => {
    if (rules.miss) return failWith(rules.miss);
    const { domains, folders, icon, image, name, rule, token } = np.draft;
    return $fetch<ProjectCreated>("/api/projects", {
      body: {
        domains: domains.map(({ icon: drawn, name: title, note, rule: text, teams }) => ({
          name: title,
          note,
          ...(drawn ? { icon: drawn } : {}),
          rule: text,
          teams: teams.map((one) => ({ name: one.name, ...(one.rule ? { rule: one.rule } : {}) })),
        })),
        folders,
        name: name.trim(),
        token: token.trim(),
        ...(rule.trim() ? { rule: { text: rule } } : {}),
        ...(icon ? { icon } : {}),
        ...(image ? { image } : {}),
      },
      method: "POST",
    });
  };

  const leadsOf = ({ domains }: ProjectCreated, drafted: DraftDomain[]): LeadStart[] =>
    domains.flatMap(({ slug, title }) => {
      const from = drafted.find((one) => one.name === title);
      if (!from) return [];
      const { id, lead, note } = from;
      const voice = DraftVoices.pickOf(from);
      return [{ id, lead, note, slug, state: "waiting" as const, title, ...(voice ? { voice } : {}) }];
    });

  const create = async (): Promise<void> => {
    refusal.value = undefined;
    isMaking.value = true;
    await rules.settled();
    const project = await post().catch((error: unknown) => {
      refusal.value = capital(failReason(error) ?? "The project was not created.");
      return undefined;
    });
    isMaking.value = false;
    if (!project) return;
    made.value = { leads: leadsOf(project, np.draft.domains), project };
    $orgOrder().begin(project);
    await task.reloadProjects();
    await startAll(made.value.leads);
  };

  /** Opens Chief of Staff's chat, which goes on from what was said here. */
  const land = (): void => {
    if (!made.value) return;
    const { leads, project } = made.value;
    front.pick(project.key);
    chief.begin(project.key, {
      leads: leads.map(({ lead, slug, state }) => ({ lead, slug, state })),
      talk: np.draft.talk.map(({ isMine, text }) => ({ isMine, text })),
    });
    chief.open();
  };

  const clear = (): void => {
    made.value = undefined;
    refusal.value = undefined;
  };

  const retry = (): Promise<void> => startAll(late.value);

  return { clear, create, isMaking, isSettled, land, late, made, refusal, retry };
});
