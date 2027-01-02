import { keyBy, uniq } from "es-toolkit";
import type { ChartWay, FolderScan, ProposedFace } from "~~/shared/types/project";
import { Workstreams } from "~~/shared/utils/workstream/name";
import type { Project } from "~~/shared/types/workstream/state";
import type { ChartCut, DraftChart, DraftDomain, DraftTexts, ProjectDraft } from "~/utils/project";

interface Face {
  icon?: string;
  image?: string;
}

interface Past {
  domains: DraftDomain[];
  face: Face;
  ask?: symbol;
  way?: ChartWay;
}

const clone = (): ProjectDraft => structuredClone(ProjectDrafts.EMPTY);

export const $editor = defineStore(() => {
  const task = $task();
  const { draft } = toRefs($saved().project);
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

  const { run: trustFolder } = useAction(api.project.trust);
  const trust = async (path: string): Promise<void> => {
    await trustFolder(path);
    await scan([path]);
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
    const { domains, icon, image, way } = draft.value;
    past.value = [...past.value, { domains, face: { icon, image }, ...filled({ ask: asking, way }) }];
  };

  const setFace = ({ icon, image }: Face): void => {
    keep();
    draft.value.icon = icon;
    draft.value.image = image;
  };

  const adoptFace = ({ icon, image, name, tag }: ProposedFace): void => {
    const held = draft.value;
    const isChosen = held.icon !== held.proposed.icon || held.image !== held.proposed.image;
    const drawn: Face = icon && NameIcon.isIcon(icon) ? { icon } : {};
    const face = image ? { image } : drawn;
    held.proposed = { ...face, ...filled({ name, tag }) };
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

  const forgetRuleOf = (names: string[]): void => {
    const held = draft.value;
    if (!held.isRuleTyped && ChartCuts.isNamedIn(held.rule, names)) held.rule = "";
  };

  const cut = (change: ChartCut): void => {
    edit(ChartCuts.made(change));
    const { cut: before, leadTexts } = draft.value;
    draft.value.cut = uniq([...before, ...change.names]);
    if (leadTexts) draft.value.leadTexts = ChartCuts.textsWithout(leadTexts, change.names);
    forgetRuleOf(change.names);
  };

  const turned = computed((): DraftChart | undefined => {
    const { other, way } = draft.value;
    const domains = ChartCuts.without(other?.domains ?? [], gone.value);
    return other && way && domains.length ? { ...other, domains } : undefined;
  });

  // The chart that goes keeps its leads and their rules, so turning back finds it as it was left.
  const put = (domains: DraftDomain[], way?: ChartWay): void => {
    const held = draft.value;
    const { domains: was, way: left } = held;
    if (left && way && left.split !== way.split) {
      held.other = { ...left, domains: was };
      forgetRuleOf(ChartCuts.goneFrom({ cut: ChartCuts.piecesOf(was).map(({ name }) => name), domains }));
    }
    held.way = way;
    held.domains = domains;
  };

  const turn = (): void => {
    if (!turned.value) return;
    const { domains, ...way } = turned.value;
    keep();
    put(domains, way);
  };

  const editFor = <T>(ask: symbol, change: () => T): T => {
    asking = ask;
    const result = change();
    asking = undefined;
    return result;
  };

  const amend = (id: string, change: Partial<DraftDomain>): void => {
    draft.value.domains = ProjectDrafts.amended(draft.value.domains, { change, id });
  };
  const setTexts = (id: string, texts: DraftTexts): void => {
    if (id === ProjectDrafts.PROJECT) draft.value.leadTexts = texts;
    else amend(id, { texts });
  };

  const undo = (): boolean => {
    const last = past.value.at(-1);
    if (!last) return false;
    past.value = past.value.slice(0, -1);
    put(ProjectDrafts.restored(last.domains, draft.value.domains), last.way);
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
    setTexts,
    setToken,
    toFix,
    tokenClash,
    trust,
    turn,
    turned,
    undo,
  };
});
