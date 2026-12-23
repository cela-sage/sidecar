import { useLocalStorage } from "@vueuse/core";
import type { FolderScan } from "~~/shared/types/project";
import type { DraftDomain, DraftTeam, ProjectDraft } from "~/utils/project";

export interface UndoSpot {
  /** The domain or the team that left, as the button names it. */
  label: string;
  /** Its place among its own, where the line it hung from closes. */
  at: number;
  domainId?: string;
}

interface Past {
  domains: DraftDomain[];
  spot?: UndoSpot;
}

const STORE_KEY = "sc:project-draft-leads";

const clone = (): ProjectDraft => structuredClone(ProjectDrafts.EMPTY);

export const $newProject = defineStore(() => {
  const task = $task();
  const draft = useLocalStorage<ProjectDraft>(STORE_KEY, clone(), { mergeDefaults: true });
  const scans = ref<Record<string, FolderScan>>({});
  const past = ref<Past[]>([]);

  const hasDraft = computed(() => draft.value.folders.length > 0);
  const scanned = computed(() => draft.value.folders.flatMap((path) => scans.value[path] ?? []));
  const toFix = computed(() => scanned.value.filter(DraftFolders.issueOf).length);
  const undoSpot = computed(() => past.value.at(-1)?.spot);
  const tokenClash = computed(() =>
    task.projects.find((one) => one.token.toLowerCase() === draft.value.token.trim().toLowerCase()),
  );
  const isTokenValid = computed(() => /^[^[\]]+$/.test(draft.value.token.trim()));

  const nameDraft = (): void => {
    const held = draft.value;
    if (!held.isNamed) held.name = ProjectDrafts.nameFrom(held.folders[0]);
    if (!held.isTokened) held.token = held.name;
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

  const setName = (name: string): void => {
    draft.value.name = name;
    draft.value.isNamed = true;
    nameDraft();
  };

  const setToken = (token: string): void => {
    draft.value.token = token;
    draft.value.isTokened = true;
  };

  const setFace = ({ icon, image }: { icon?: string; image?: string }): void => {
    draft.value.icon = icon;
    draft.value.image = image;
  };

  const edit = (domains: DraftDomain[], spot?: UndoSpot): void => {
    past.value.push({ domains: draft.value.domains, ...(spot ? { spot } : {}) });
    draft.value.domains = domains;
  };

  const amend = (id: string, change: Partial<DraftTeam>): void => {
    draft.value.domains = ProjectDrafts.amended(draft.value.domains, { change, id });
  };

  const undo = (): boolean => {
    const last = past.value.pop();
    if (!last) return false;
    draft.value.domains = ProjectDrafts.restored(last.domains, draft.value.domains);
    return true;
  };

  const setRule = (text: string, isTyped: boolean): void => {
    draft.value.rule = text;
    draft.value.isRuleTyped = isTyped;
  };

  const clear = (): void => {
    draft.value = clone();
    past.value = [];
  };

  void scan(draft.value.folders);

  return {
    addFolders,
    amend,
    clear,
    draft,
    edit,
    hasDraft,
    isTokenValid,
    nameDraft,
    pick,
    removeFolder,
    replaceFolder,
    scan,
    scanned,
    setFace,
    setName,
    setRule,
    setToken,
    toFix,
    tokenClash,
    undo,
    undoSpot,
  };
});
