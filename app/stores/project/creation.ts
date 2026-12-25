import type { ProjectCreated } from "~~/server/utils/project/edit";
import type { VoicePick } from "~~/shared/utils/project";
import type { AgentLook } from "~~/shared/types/look";
import type { DraftDomain } from "~/utils/project";
import { $editor } from "./editor.ts";
import { $outfits } from "./outfits.ts";
import { $rules } from "./rules.ts";

export interface LeadStart {
  /** Its domain's id in the draft. */
  id: string;
  lead: string;
  look: AgentLook;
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

export const $creation = defineStore(() => {
  const editor = $editor();
  const rules = $rules();
  const outfits = $outfits();
  const task = $task();
  const chief = $chief();
  const front = $frontProject();
  const made = ref<Creation>();
  const isMaking = ref(false);
  const refusal = ref<string>();
  const { run: spawn } = useAction(api.conversation.spawn);
  const { run: createProject } = useAction(api.project.create);

  const isSettled = computed(() => !!made.value?.leads.every(({ state }) => state === "failed" || state === "started"));

  const late = computed(() => (isSettled.value && made.value?.leads.filter(({ state }) => state === "failed")) || []);

  const handoverOf = ({ note, title }: LeadStart): string =>
    `You lead ${title} in ${editor.draft.name}${note ? `, which is ${note}` : ""}. The project was set up just now, so read your rules and wait for the first ask.`;

  const startLead = async (lead: LeadStart): Promise<void> => {
    lead.state = "starting";
    lead.failure = undefined;
    const { lead: name, slug, voice } = lead;
    const body = { name, slug, text: handoverOf(lead), ...filled({ voice }) };
    const spawned = await spawn(body).catch((error: unknown) => {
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
    const { domains, folders, icon, image, name, rule, token } = editor.draft;
    return createProject({
      domains: domains.map((domain) => {
        const { color, icon: drawn, name: title, note, rule: text, teams } = domain;
        return {
          color,
          name: title,
          note,
          ...filled({ icon: drawn, outfit: DraftLeads.outfitOf(domain, domains) }),
          rule: text,
          teams: teams.map((one) => ({ name: one.name, ...filled({ rule: one.rule }) })),
        };
      }),
      folders,
      name: name.trim(),
      token: token.trim(),
      ...(rule.trim() ? { rule: { text: rule } } : {}),
      ...filled({ icon, image }),
    });
  };

  const leadsOf = ({ domains }: ProjectCreated, drafted: DraftDomain[]): LeadStart[] =>
    domains.flatMap(({ slug, title }) => {
      const from = drafted.find((one) => one.name === title);
      if (!from) return [];
      const { id, lead, note } = from;
      const voice = DraftVoices.pickOf(from);
      const look = DraftLeads.lookOf(from, drafted);
      return [{ id, lead, look, note, slug, state: "waiting" as const, title, ...filled({ voice }) }];
    });

  const create = async (): Promise<void> => {
    refusal.value = undefined;
    isMaking.value = true;
    await rules.settled();
    await outfits.settled();
    const project = await post().catch((error: unknown) => {
      refusal.value = capital(failReason(error) ?? "The project was not created.");
      return undefined;
    });
    isMaking.value = false;
    if (!project) return;
    made.value = { leads: leadsOf(project, editor.draft.domains), project };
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
      talk: editor.draft.talk.map(({ isMine, text }) => ({ isMine, text })),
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
