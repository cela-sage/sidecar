import { useLocalStorage, useThrottleFn } from "@vueuse/core";
import type { FolderScan, ProjectProposal } from "~~/shared/types/project";
import type { Spawned } from "~~/shared/types/conversation/spawn";
import type { Project } from "~~/shared/types/workstream/state";
import type { DraftDomain, ProjectDraft } from "~/utils/project";

interface ProjectCreated extends Project {
  domains: { slug: string; title: string }[];
}

export interface LeadStart {
  slug: string;
  title: string;
  note: string;
  state: "waiting" | "starting" | "started" | "failed";
  key?: string;
  failure?: string;
  isIconKept?: boolean;
}

export interface Creation {
  project: ProjectCreated;
  leads: LeadStart[];
}

interface LastMerge {
  domains: DraftDomain[];
  text: string;
}

const LISTEN_MS = 120;
const STORE_KEY = "sc:project-draft";

const clone = (): ProjectDraft => structuredClone(toRaw(ProjectDrafts.EMPTY));

export const $newProject = defineStore(() => {
  const task = $task();
  const flow = $projectFlow();
  const channel = $channel();
  const door = $door();
  const draft = useLocalStorage<ProjectDraft>(STORE_KEY, clone(), { mergeDefaults: true });
  const scans = ref<Record<string, FolderScan>>({});
  const proposal = ref<ProjectProposal>();
  const creation = ref<Creation>();
  const isMaking = ref(false);
  const refusal = ref<string>();
  const lastMerge = ref<LastMerge>();

  const hasDraft = computed(() => draft.value.folders.length > 0);
  const scanned = computed(() => draft.value.folders.flatMap((path) => scans.value[path] ?? []));
  const toFix = computed(() => scanned.value.filter(ProjectDrafts.issueOf).length);
  const isReadingStale = computed(() => {
    const { folders, counted } = draft.value;
    return !!counted.length && [...folders].sort().join() !== [...counted].sort().join();
  });
  const added = computed(() => draft.value.folders.filter((one) => !draft.value.counted.includes(one)));
  const phase = computed(() => {
    if (draft.value.isMine) return "ready";
    return proposal.value?.phase ?? (draft.value.domains.length ? "ready" : "reading");
  });
  const tokenClash = computed(() =>
    task.projects.find((one) => one.token.toLowerCase() === draft.value.token.trim().toLowerCase()),
  );
  const isTokenValid = computed(() => /^[^[\]]+$/.test(draft.value.token.trim()));
  const claudeFiles = computed(() => scanned.value.filter((one) => one.hasClaude).length);

  const nameDraft = (): void => {
    const name = ProjectDrafts.nameFrom(draft.value.folders[0]);
    if (!draft.value.isNamed) draft.value.name = name;
    if (!draft.value.isTokened) draft.value.token = draft.value.name;
  };

  const scan = async (paths: string[]): Promise<FolderScan[]> => {
    if (!paths.length) return [];
    const list = await $fetch<FolderScan[]>("/api/projects/scan", { body: { paths }, method: "POST" });
    scans.value = { ...scans.value, ...Object.fromEntries(list.map((one) => [one.path, one])) };
    return list;
  };

  const addFolders = async (paths: string[]): Promise<void> => {
    const list = await scan(paths);
    const fresh = list.map((one) => one.path).filter((one) => !draft.value.folders.includes(one));
    draft.value.folders.push(...fresh);
    nameDraft();
  };

  const removeFolder = (path: string): void => {
    draft.value.folders = draft.value.folders.filter((one) => one !== path);
    nameDraft();
  };

  const replaceFolder = async (path: string, next: string): Promise<void> => {
    const [found] = await scan([next]);
    if (!found) return;
    draft.value.folders = draft.value.folders.map((one) => (one === path ? found.path : one));
    nameDraft();
  };

  const pick = async (): Promise<void> => {
    await addFolders(await ShellPicks.folders());
  };

  const adopt = (made: ProjectProposal): void => {
    proposal.value = made;
    const held = draft.value;
    held.proposalId = made.id;
    held.counted = made.reads.map((one) => one.path);
    held.seatChars = made.seatChars;
    if (made.summary) held.summary = made.summary;
    if (!held.isMine) held.domains = made.domains.map(ProjectDrafts.domainOf);
    if (held.ruleChoice !== "waiting" || made.rule.state === "drafting") return;
    held.rule = made.rule.state === "drafted" ? made.rule.text : ProjectDrafts.starterOf(held.name);
    held.ruleChoice = "proposed";
  };

  const load = async (): Promise<void> => {
    const id = draft.value.proposalId;
    if (!id) return;
    const made = await $fetch<ProjectProposal>(`/api/projects/proposals/${encodeURIComponent(id)}`).catch(
      () => undefined,
    );
    if (made) return adopt(made);
    draft.value.proposalId = undefined;
    proposal.value = undefined;
  };

  const listen = useThrottleFn(() => void load(), LISTEN_MS, true);

  const heard = ({ id }: { id: string }): void => {
    if (id === draft.value.proposalId) void listen();
  };

  const read = async (): Promise<void> => {
    if (draft.value.proposalId) return void load();
    const { folders } = draft.value;
    adopt(await $fetch<ProjectProposal>("/api/projects/proposals", { body: { folders }, method: "POST" }));
  };

  const retry = async (): Promise<void> => {
    const id = draft.value.proposalId;
    if (!id) return read();
    adopt(await $fetch<ProjectProposal>(`/api/projects/proposals/${encodeURIComponent(id)}/retry`, { method: "POST" }));
  };

  const readAgain = async (): Promise<void> => {
    const id = draft.value.proposalId;
    if (!id) return read();
    draft.value.isMine = false;
    draft.value.ruleChoice = draft.value.ruleChoice === "edited" ? "edited" : "waiting";
    const { folders } = draft.value;
    const path = `/api/projects/proposals/${encodeURIComponent(id)}`;
    adopt(await $fetch<ProjectProposal>(path, { body: { folders }, method: "PUT" }));
  };

  const writeOwn = (): void => {
    draft.value.isMine = true;
  };

  const editDomains = (next: DraftDomain[]): void => {
    draft.value.isMine = true;
    draft.value.domains = next;
  };

  const rename = (id: string, name: string): void =>
    editDomains(draft.value.domains.map((one) => (one.id === id ? { ...one, name } : one)));

  const removeDomain = (id: string): void => editDomains(draft.value.domains.filter((one) => one.id !== id));

  const addDomain = (name: string): void =>
    editDomains([...draft.value.domains, { id: crypto.randomUUID(), name, note: "", folders: [], rule: "" }]);

  const setDomainRule = (id: string, rule: string): void =>
    editDomains(draft.value.domains.map((one) => (one.id === id ? { ...one, rule, isRuleTyped: true } : one)));

  const setDomainIcon = (id: string, icon: string): void =>
    editDomains(draft.value.domains.map((one) => (one.id === id ? { ...one, icon: icon || undefined } : one)));

  // The create call carries no icon, so each pick is set once its domain exists, and a miss keeps the one its name picks.
  const setIcons = async (made: ProjectCreated, domains: DraftDomain[]): Promise<Set<string>> => {
    const icons = new Map(domains.flatMap(({ name, icon }) => (icon ? [[name, icon] as const] : [])));
    const missed = new Set<string>();
    await Promise.all(
      made.domains.map(async ({ slug, title }) => {
        const icon = icons.get(title);
        if (!icon) return;
        const path = `/api/domains/${encodeURIComponent(slug)}/icon`;
        await $fetch(path, { body: { icon }, method: "PUT" }).catch(() => missed.add(slug));
      }),
    );
    return missed;
  };

  const merge = (fromId: string, intoId: string): void => {
    const { domains } = draft.value;
    const [from, into] = [domains.find((one) => one.id === fromId), domains.find((one) => one.id === intoId)];
    if (!from || !into || from === into) return;
    lastMerge.value = { domains: structuredClone(toRaw(domains)), text: `${from.name} merged into ${into.name}` };
    const joined = ProjectDrafts.merged(into, from);
    editDomains(domains.filter((one) => one.id !== fromId).map((one) => (one.id === intoId ? joined : one)));
  };

  const undoMerge = (): void => {
    if (!lastMerge.value) return;
    editDomains(lastMerge.value.domains);
    lastMerge.value = undefined;
  };

  const editRule = (text: string): void => {
    draft.value.rule = text;
    draft.value.ruleChoice = "edited";
  };

  const setFace = (face: { icon?: string; image?: string }): void => {
    draft.value.icon = face.icon;
    draft.value.image = face.image;
  };

  const handoverOf = ({ title, note }: LeadStart): string =>
    `You lead ${title} in ${draft.value.name}${note ? `, which is ${note}` : ""}. The project was set up just now, so read your rules and wait for the first ask.`;

  const startLead = async (lead: LeadStart): Promise<void> => {
    lead.state = "starting";
    const spawned = await $fetch<Spawned>("/api/spawn", {
      body: { slug: lead.slug, text: handoverOf(lead) },
      method: "POST",
    }).catch((error: unknown) => {
      lead.failure = failReason(error) ?? "The session failed to start.";
      return undefined;
    });
    lead.state = spawned ? "started" : "failed";
    if (spawned?.key) lead.key = spawned.key;
  };

  const land = (): void => {
    const made = creation.value;
    if (!made) return;
    const [first] = made.project.domains;
    door.showFirstStatus({
      project: made.project.name,
      summary: draft.value.summary,
      domains: made.leads,
    });
    draft.value = clone();
    proposal.value = undefined;
    creation.value = undefined;
    lastMerge.value = undefined;
    flow.close();
    if (first) channel.land({ slug: first.slug });
  };

  const startLeads = async (): Promise<void> => {
    const made = creation.value;
    if (!made) return;
    for (const lead of made.leads) if (lead.state !== "started") await startLead(lead);
    if (made.leads.every((one) => one.state === "started")) land();
  };

  const retryLead = async (lead: LeadStart): Promise<void> => {
    await startLead(lead);
    if (creation.value?.leads.every((one) => one.state === "started")) land();
  };

  const create = async (): Promise<void> => {
    const held = draft.value;
    refusal.value = undefined;
    isMaking.value = true;
    const made = await $fetch<ProjectCreated>("/api/projects", {
      method: "POST",
      body: {
        name: held.name.trim(),
        token: held.token.trim(),
        folders: held.folders,
        ...(held.icon ? { icon: held.icon } : {}),
        ...(held.image ? { image: held.image } : {}),
        rule: { text: held.rule, isDraft: held.ruleChoice === "left" },
        domains: held.domains.map(({ name, note, rule, emoji, isRuleTyped }) => ({
          name,
          note,
          ...(emoji ? { emoji } : {}),
          rule,
          isDraft: held.ruleChoice !== "used" && !isRuleTyped,
        })),
      },
    }).catch((error: unknown) => {
      refusal.value = failReason(error) ?? "The project was not created.";
      return undefined;
    });
    isMaking.value = false;
    if (!made) return;
    await task.reloadProjects();
    const notes = new Map(held.domains.map((one) => [one.name, one.note]));
    const missed = await setIcons(made, held.domains);
    creation.value = {
      project: made,
      leads: made.domains.map(({ slug, title }) => ({
        slug,
        title,
        note: notes.get(title) ?? "",
        state: "waiting",
        ...(missed.has(slug) ? { isIconKept: true } : {}),
      })),
    };
    await startLeads();
  };

  const discard = (): void => {
    draft.value = clone();
    proposal.value = undefined;
    lastMerge.value = undefined;
    flow.close();
  };

  void load();
  void scan(draft.value.folders);

  return {
    addDomain,
    addFolders,
    added,
    claudeFiles,
    create,
    creation,
    discard,
    draft,
    editRule,
    hasDraft,
    heard,
    isMaking,
    isReadingStale,
    isTokenValid,
    land,
    lastMerge,
    merge,
    nameDraft,
    phase,
    pick,
    proposal,
    read,
    readAgain,
    refusal,
    removeDomain,
    removeFolder,
    rename,
    replaceFolder,
    retry,
    retryLead,
    scan,
    scanned,
    setDomainIcon,
    setDomainRule,
    setFace,
    toFix,
    tokenClash,
    undoMerge,
    writeOwn,
  };
});
