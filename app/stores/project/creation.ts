import type { Spawned } from "~~/shared/types/conversation/spawn";
import type { Project } from "~~/shared/types/workstream/state";
import type { DraftDomain } from "~/utils/project";

interface ProjectCreated extends Project {
  domains: { slug: string; title: string }[];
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
}

export interface Creation {
  leads: LeadStart[];
  project: ProjectCreated;
}

export const $projectCreation = defineStore(() => {
  const np = $newProject();
  const rules = $projectRule();
  const task = $task();
  const door = $door();
  const channel = $channel();
  const made = ref<Creation>();
  const isMaking = ref(false);
  const refusal = ref<string>();

  const isSettled = computed(() => !!made.value?.leads.every(({ state }) => state === "failed" || state === "started"));

  // The create call carries no icon, so each pick is set once its domain exists, and a miss keeps the one its name picks.
  const setIcon = async (slug: string, icon?: string): Promise<void> => {
    if (!icon) return;
    const path = `/api/domains/${encodeURIComponent(slug)}/icon`;
    await $fetch(path, { body: { icon }, method: "PUT" }).catch((error: unknown) =>
      console.error(`[project] the icon of ${slug} was not set`, error),
    );
  };

  const handoverOf = ({ note, title }: LeadStart): string =>
    `You lead ${title} in ${np.draft.name}${note ? `, which is ${note}` : ""}. The project was set up just now, so read your rules and wait for the first ask.`;

  const startLead = async (lead: LeadStart): Promise<void> => {
    lead.state = "starting";
    lead.failure = undefined;
    const body = { name: lead.lead, slug: lead.slug, text: handoverOf(lead) };
    const spawned = await $fetch<Spawned>("/api/spawn", { body, method: "POST" }).catch((error: unknown) => {
      lead.failure = capital(failReason(error) ?? "The session failed to start.");
      return undefined;
    });
    lead.state = spawned ? "started" : "failed";
    if (spawned?.key) lead.key = spawned.key;
  };

  const post = async (): Promise<ProjectCreated> => {
    if (rules.miss) return failWith(rules.miss);
    const { domains, folders, icon, image, name, rule, token } = np.draft;
    return $fetch<ProjectCreated>("/api/projects", {
      body: {
        domains: domains.map(({ emoji, name: title, note, rule: text, teams }) => ({
          name: title,
          note,
          ...(emoji ? { emoji } : {}),
          rule: text,
          teams: teams.map((one) => ({ name: one.name, ...(one.rule ? { rule: one.rule } : {}) })),
        })),
        folders,
        name: name.trim(),
        rule: { text: rule },
        token: token.trim(),
        ...(icon ? { icon } : {}),
        ...(image ? { image } : {}),
      },
      method: "POST",
    });
  };

  const leadsOf = ({ domains }: ProjectCreated, drafted: DraftDomain[]): LeadStart[] =>
    domains.flatMap(({ slug, title }) => {
      const from = drafted.find((one) => one.name === title);
      return from ? [{ id: from.id, lead: from.lead, note: from.note, slug, state: "waiting" as const, title }] : [];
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
    const drafted = np.draft.domains;
    made.value = { leads: leadsOf(project, drafted), project };
    await task.reloadProjects();
    await Promise.all(made.value.leads.map((one) => setIcon(one.slug, drafted.find(({ id }) => id === one.id)?.icon)));
    for (const lead of made.value.leads) await startLead(lead);
  };

  /** Opens the first domain's channel, with Chief of Staff beside it. */
  const land = (): void => {
    if (!made.value) return;
    const { leads, project } = made.value;
    const [first] = project.domains;
    door.showFirstStatus({ domains: leads, project: project.name, summary: np.draft.summary });
    if (first) channel.land({ slug: first.slug });
  };

  const clear = (): void => {
    made.value = undefined;
    refusal.value = undefined;
  };

  return { clear, create, isMaking, isSettled, land, made, refusal, retry: startLead };
});
