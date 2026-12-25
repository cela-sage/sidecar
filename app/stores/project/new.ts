import { useLocalStorage } from "@vueuse/core";
import { keyBy, uniq } from "es-toolkit";
import type { FolderScan, ProposedFace } from "~~/shared/types/project";
import { Workstreams } from "~~/shared/utils/workstream/name";
import type { Project } from "~~/shared/types/workstream/state";
import type { ChartCut, DraftDomain, ProjectDraft } from "~/utils/project";

interface Face {
  icon?: string;
  image?: string;
}

interface Past {
  domains: DraftDomain[];
  face: Face;
  /** Everything that one ask changed comes back with one undo. */
  ask?: symbol;
}

const STORE_KEY = "sc:project-draft-voices";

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
  const holderOf = (token: string): Project | undefined =>
    task.projects.find((one) => one.token.toLowerCase() === token.trim().toLowerCase());
  const tokenClash = computed(() => holderOf(draft.value.token));
  const isEdited = computed(() => past.value.length > 0);
  const before = computed(() => past.value.at(-1)?.domains);
  const gone = computed(() => ChartCuts.goneFrom(draft.value));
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

  const { run: scanFolders } = useAction(api.project.scan);
  const scan = async (paths: string[]): Promise<FolderScan[]> => {
    if (!paths.length) return [];
    const list = await scanFolders(paths);
    scans.value = { ...scans.value, ...keyBy(list, ({ path }) => path) };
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

  const pickImage = async (): Promise<void> => {
    const image = await ShellPicks.image();
    if (image) setFace({ image });
  };

  const setName = (name: string): void => {
    draft.value.isNamed = true;
    callIt(name);
  };

  const setToken = (token: string): void => {
    draft.value.token = token;
    draft.value.isTokened = true;
  };

  const keep = (): void => {
    if (asking && past.value.at(-1)?.ask === asking) return;
    const { domains, icon, image } = draft.value;
    past.value = [...past.value, { domains, face: { icon, image }, ...(asking ? { ask: asking } : {}) }];
  };

  const setFace = ({ icon, image }: Face): void => {
    keep();
    draft.value.icon = icon;
    draft.value.image = image;
  };

  /** Takes what Chief of Staff would call it and draw it as, where the user has not chosen. */
  const adoptFace = ({ icon, image, name, tag }: ProposedFace): void => {
    const held = draft.value;
    const isChosen = held.icon !== held.proposed.icon || held.image !== held.proposed.image;
    const drawn: Face = icon && NameIcon.isIcon(icon) ? { icon } : {};
    const face = image ? { image } : drawn;
    held.proposed = { ...face, ...(name ? { name } : {}), ...(tag ? { tag } : {}) };
    if (!isChosen) {
      held.icon = face.icon;
      held.image = face.image;
    }
    nameDraft();
  };

  const edit = (domains: DraftDomain[]): void => {
    keep();
    draft.value.domains = domains;
  };

  /** Takes something off the chart, and whatever spoke of it is written again. */
  const cut = (change: ChartCut): void => {
    edit(ChartCuts.made(change));
    const held = draft.value;
    held.cut = uniq([...held.cut, ...change.names]);
    if (!held.isRuleTyped && ChartCuts.isNamedIn(held.rule, change.names)) held.rule = "";
  };

  /** Runs one of the changes an ask makes, so that one undo brings back all of them. */
  const editFor = <T>(ask: symbol, change: () => T): T => {
    asking = ask;
    const result = change();
    asking = undefined;
    return result;
  };

  const amend = (id: string, change: Partial<DraftDomain>): void => {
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
    before,
    clear,
    cut,
    draft,
    edit,
    editFor,
    gone,
    hasDraft,
    isEdited,
    isTokenValid,
    nameClash,
    pick,
    pickImage,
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
  };
});
