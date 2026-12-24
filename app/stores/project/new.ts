import { useLocalStorage } from "@vueuse/core";
import type { FolderScan, ProposedFace } from "~~/shared/types/project";
import { Workstreams } from "~~/shared/utils/workstream/name";
import type { Project } from "~~/shared/types/workstream/state";
import type { DraftDomain, DraftTeam, ProjectDraft } from "~/utils/project";

export interface UndoSpot {
  /** The domain or the team that left, as the button names it. */
  label: string;
  /** Its place among its own, where the line it hung from closes. */
  at: number;
  domainId?: string;
}

interface Face {
  icon?: string;
  image?: string;
}

interface Past {
  domains: DraftDomain[];
  face: Face;
  /** Everything that one ask changed comes back with one undo. */
  ask?: symbol;
  spot?: UndoSpot;
}

const STORE_KEY = "sc:project-draft-leads";

const clone = (): ProjectDraft => structuredClone(ProjectDrafts.EMPTY);

export const $newProject = defineStore(() => {
  const task = $task();
  const draft = useLocalStorage<ProjectDraft>(STORE_KEY, clone(), { mergeDefaults: true });
  const scans = ref<Record<string, FolderScan>>({});
  const past = shallowRef<Past[]>([]);
  let asking: symbol | undefined;

  const hasDraft = computed(() => draft.value.folders.length > 0);
  const scanned = computed(() => draft.value.folders.flatMap((path) => scans.value[path] ?? []));
  const toFix = computed(() => scanned.value.filter(DraftFolders.issueOf).length);
  const undoSpot = computed(() => past.value.at(-1)?.spot);
  const holderOf = (token: string): Project | undefined =>
    task.projects.find((one) => one.token.toLowerCase() === token.trim().toLowerCase());
  const tokenClash = computed(() => holderOf(draft.value.token));
  const nameClash = computed(() => task.projects.find(({ key }) => key === Workstreams.slugOf(draft.value.name)));
  const isTokenValid = computed(() => /^[^[\]]+$/.test(draft.value.token.trim()));

  const freeTag = (tag: string): string => {
    let free = tag;
    for (let count = 2; holderOf(free); count += 1) free = `${tag}${count}`;
    return free;
  };

  // A name the user typed has a tag of its own, and one that is only proposed keeps the tag proposed with it.
  const callIt = (name: string): void => {
    const held = draft.value;
    held.rule = ProjectDrafts.renamed(held, name);
    held.name = name;
    if (!held.isTokened) held.token = freeTag((!held.isNamed && held.proposed.tag) || ProjectDrafts.tagOf(name));
  };
  const nameDraft = (): void => {
    const { folders, isNamed, name, proposed } = draft.value;
    callIt(isNamed ? name : (proposed.name ?? ProjectDrafts.nameFrom(folders[0])));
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
    draft.value.isNamed = true;
    callIt(name);
  };

  const setToken = (token: string): void => {
    draft.value.token = token;
    draft.value.isTokened = true;
  };

  const keep = (spot?: UndoSpot): void => {
    if (asking && past.value.at(-1)?.ask === asking) return;
    const { domains, icon, image } = draft.value;
    const more = { ...(asking ? { ask: asking } : {}), ...(spot ? { spot } : {}) };
    past.value = [...past.value, { domains, face: { icon, image }, ...more }];
  };

  const setFace = ({ icon, image }: Face): void => {
    keep();
    draft.value.icon = icon;
    draft.value.image = image;
  };

  /** Takes what Chief of Staff would call it and draw it as, where the user has not chosen. */
  const adoptFace = ({ icon, name, tag }: ProposedFace): void => {
    const held = draft.value;
    held.proposed = { ...(name ? { name } : {}), ...(tag ? { tag } : {}) };
    if (icon && NameIcon.isIcon(icon) && !held.icon && !held.image) held.icon = icon;
    nameDraft();
  };

  const edit = (domains: DraftDomain[], spot?: UndoSpot): void => {
    keep(spot);
    draft.value.domains = domains;
  };

  /** Runs one of the changes an ask makes, so that one undo brings back all of them. */
  const editFor = <T>(ask: symbol, change: () => T): T => {
    asking = ask;
    const result = change();
    asking = undefined;
    return result;
  };

  const amend = (id: string, change: Partial<DraftTeam>): void => {
    draft.value.domains = ProjectDrafts.amended(draft.value.domains, { change, id });
  };

  const undo = (): boolean => {
    const last = past.value.at(-1);
    if (!last) return false;
    past.value = past.value.slice(0, -1);
    draft.value.domains = ProjectDrafts.restored(last.domains, draft.value.domains);
    draft.value.icon = last.face.icon;
    draft.value.image = last.face.image;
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
    adoptFace,
    amend,
    clear,
    draft,
    edit,
    editFor,
    hasDraft,
    isTokenValid,
    nameClash,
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
