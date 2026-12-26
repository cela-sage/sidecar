import type { Agent } from "@cela/design";
import { until } from "@vueuse/core";
import type { ProjectCreated } from "~~/server/utils/project/edit";
import type { VoicePick } from "~~/shared/utils/project";
import type { AgentLook } from "~~/shared/types/look";
import type { DraftDomain } from "~/utils/project";
import { $editor } from "./editor.ts";
import { $lead } from "./lead.ts";
import { $outfits } from "./outfits.ts";
import { $rules } from "./rules.ts";

export interface LeadStart {
  /** Its domain's id in the draft. */
  id: string;
  lead: string;
  look: AgentLook;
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

/** Where the Project Lead is on the last screen: not there yet, named by Chief of Staff, on its way out of it, or standing there. */
export type LeadPlace = "away" | "coming" | "here" | "named";

// Its color is most often known by then, and a picture picked at the last moment is still looked at.
const DRESS_MS = 12_000;

export const $creation = defineStore(() => {
  const editor = $editor();
  const rules = $rules();
  const outfits = $outfits();
  const task = $task();
  const projectLead = $lead();
  const front = $frontProject();
  const made = ref<Creation>();
  const isMaking = ref(false);
  const isDressed = ref(false);
  const place = ref<LeadPlace>("away");
  const refusal = ref<string>();
  const { run: spawn } = useAction(api.conversation.spawn);
  const { run: createProject } = useAction(api.project.create);
  const { run: keepTalk } = useAction(api.project.keepTalk);

  const isSettled = computed(() => !!made.value?.leads.every(({ state }) => state === "failed" || state === "started"));

  const late = computed(() => (isSettled.value && made.value?.leads.filter(({ state }) => state === "failed")) || []);

  const own = computed(() => {
    const project = made.value?.project;
    return task.projects.find(({ key }) => key === project?.key)?.lead ?? project?.lead;
  });
  const face = computed((): Agent => projectLeadFace(own.value));
  const isUp = computed(() => isSettled.value && isDressed.value && !late.value.length);

  const dress = async (): Promise<void> => {
    await until(() => !!own.value && !!Palette.wornBy(own.value)).toBe(true, { timeout: DRESS_MS });
    isDressed.value = true;
  };

  const startLead = async (lead: LeadStart): Promise<void> => {
    lead.state = "starting";
    lead.failure = undefined;
    const { lead: name, slug, voice } = lead;
    const spawned = await spawn({ isNew: true, name, slug, ...filled({ voice }) }).catch((error: unknown) => {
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
      const { id, lead } = from;
      const voice = DraftVoices.pickOf(from);
      const look = DraftLeads.lookOf(from, drafted);
      return [{ id, lead, look, slug, state: "waiting" as const, title, ...filled({ voice }) }];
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
    void dress();
    await startAll(made.value.leads);
  };

  /** Opens the Project Lead's chat, while what was said here stays with Chief of Staff. */
  const land = (): void => {
    if (!made.value) return;
    const { leads, project } = made.value;
    front.pick(project.key);
    projectLead.begin(project.key, {
      leads: leads.map(({ lead, slug, state }) => ({ lead, slug, state })),
    });
    const talk = editor.draft.talk.map(({ isMine, text }) => ({ isHis: isMine, text }));
    void keepTalk(project.key, talk).catch((error: unknown) =>
      console.error(`[project] Chief of Staff was not handed the talk that set up ${project.key}`, error),
    );
    projectLead.open();
  };

  const clear = (): void => {
    made.value = undefined;
    refusal.value = undefined;
    isDressed.value = false;
    place.value = "away";
  };

  const retry = (): Promise<void> => startAll(late.value);

  return { clear, create, face, isMaking, isSettled, isUp, land, late, made, place, refusal, retry };
});
