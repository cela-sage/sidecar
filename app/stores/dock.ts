import type { DockSize, DockTab } from "~~/shared/types/dock";
import type { Project } from "~~/shared/types/workstream/state";
import type { OrgConversation } from "~/utils/org/seat";

export type DockTool = "run" | "terminal";

export interface DockProject {
  key: string;
  name: string;
  folder?: string;
  project?: Project;
  tint?: string;
}

const NO_PROJECT = "none";
const PROMPTS = /^-?(bash|fish|sh|zsh)$/;

// It is ready once the tabs the server holds are listed, or a window that loads would open a shell beside them.
export const $dock = defineStore(() => {
  const sidecar = $sidecar();
  const task = $task();
  const tree = useOrgTree();
  const router = useRouter();
  const agents = $agentShells();
  const isListed = ref(false);
  const isReady = computed(() => isListed.value && sidecar.ready && task.projects.length > 0);
  void task.loadProjects();
  const { height, isOpen, order, tool: savedTool } = toRefs($saved().dock);
  const held = ref<DockTab[]>([]);
  const every = computed(() => [...held.value, ...agents.tabs]);
  const picked = ref<Record<string, string>>({});
  const size = ref<DockSize>({ cols: 100, rows: 16 });
  const isQuiet = ref(false);

  // Before both lists land, a conversation reads as No project, and its shell would open in the wrong folder.
  const projectOf = (key: string): DockProject => {
    const group = Org.placeOf(tree.value, key)?.group;
    if (group) {
      const { project, tint } = group;
      return { key: project.key, name: project.name, folder: project.folder, project, tint };
    }
    const cwd = sidecar.sessionOf(key)?.cwd;
    return { key: NO_PROJECT, name: "No project", ...filled({ folder: cwd }) };
  };

  const groupOf = (project: string): DockProject => {
    const group = tree.value.projects.find((one) => one.project.key === project);
    if (!group) return { key: project, name: project === NO_PROJECT ? "No project" : project };
    const { name, folder } = group.project;
    return { key: project, name, folder, project: group.project, tint: group.tint };
  };

  const bar = $frontProject();
  const front = computed((): DockProject =>
    bar.project ? groupOf(bar.project.key) : projectOf(String(router.currentRoute.value.params.key ?? "")),
  );

  const toolOf = ({ kind }: DockTab): DockTool => (kind === "run" ? "run" : "terminal");

  const tabsOf = (project: string, which: DockTool): DockTab[] =>
    Order.arranged({
      items: every.value.filter((one) => one.project === project && toolOf(one) === which),
      saved: order.value[project],
      idOf: (one) => one.id,
    });

  const shownOf = (project: string, which: DockTool): DockTab | undefined => {
    const theirs = tabsOf(project, which);
    return theirs.find((one) => one.id === picked.value[`${project}:${which}`]) ?? theirs[0];
  };

  const runs = computed(() => tabsOf(front.value.key, "run"));
  const canRun = computed(() => !!front.value.project || runs.value.length > 0);
  const tool = computed((): DockTool => (savedTool.value === "run" && canRun.value ? "run" : "terminal"));
  const tabs = computed(() => tabsOf(front.value.key, tool.value));
  const shown = computed(() => shownOf(front.value.key, tool.value));

  const show = (tab: DockTab): void => {
    picked.value = { ...picked.value, [`${tab.project}:${toolOf(tab)}`]: tab.id };
  };

  const pick = (tab: DockTab): void => {
    isQuiet.value = false;
    show(tab);
  };

  const open = (tab: DockTab): void => {
    pick(tab);
    savedTool.value = toolOf(tab);
    isOpen.value = true;
  };

  /** Opens a tool's panel, or hides it where that tool is the one in it. */
  const press = (which: DockTool): void => {
    const isIn = isOpen.value && tool.value === which;
    isQuiet.value = false;
    savedTool.value = which;
    isOpen.value = !isIn;
  };

  const place = (tab: DockTab): void => {
    held.value = [...held.value.filter((one) => one.id !== tab.id), tab];
    show(tab);
  };

  const added = (tab: DockTab): void => {
    place(tab);
    open(tab);
  };

  const sessionOf = (tab: DockTab): OrgConversation | undefined =>
    tab.key ? Org.placeOf(tree.value, tab.key)?.row : undefined;

  // A shell keeps its number while others close, so its name never moves to another one.
  const shellNameOf = (tab: DockTab): string => {
    const { id, number = 1, project, title } = tab;
    const isIdle = PROMPTS.test(title);
    const isTwin = held.value.some(
      (one) => one.id !== id && one.kind === "shell" && one.project === project && one.title === title,
    );
    const name = isIdle ? "Terminal" : title;
    return number > 1 && (isIdle || isTwin) ? `${name} ${number}` : name;
  };

  const labelOf = (tab: DockTab): string => {
    if (tab.kind === "session") return sessionOf(tab)?.name ?? tab.key ?? tab.title;
    return tab.kind === "shell" ? shellNameOf(tab) : tab.title;
  };

  const { refresh } = useApi(api.dock.list, { immediate: false });
  const { run: closeTab } = useAction(api.dock.close);
  const { run: startSession } = useAction(api.dock.session);
  const { run: startShell } = useAction(api.dock.shell);

  const hold = (next: DockTab[]): void => {
    isListed.value = true;
    held.value = next;
    const alive = new Set([...next, ...agents.tabs].map((one) => one.id));
    order.value = Object.fromEntries(
      Object.entries(order.value)
        .map(([project, ids]): [string, string[]] => [project, ids.filter((id) => alive.has(id))])
        .filter(([, ids]) => ids.length),
    );
  };

  const load = async (): Promise<void> => {
    const next = await refresh();
    if (next) hold(next);
  };

  // A prompt can echo a pasted secret, so a failed run's lines stay out of the event log and come from the server.
  const heard = (next: { tabs: DockTab[] }): void => {
    const known = new Map(held.value.map((one) => [one.id, one]));
    const wasFailed = (one: DockTab): boolean => known.get(one.id)?.status === "failed";
    hold(
      next.tabs.map((one) =>
        one.status === "failed" && wasFailed(one) ? { ...one, failing: known.get(one.id)?.failing } : one,
      ),
    );
    if (next.tabs.some((one) => one.status === "failed" && !wasFailed(one))) void load();
  };

  const move = (tab: DockTab, to: number): void => {
    const row = tabsOf(tab.project, toolOf(tab)).map((one) => one.id);
    const ids = Order.placed({ shown: row, saved: order.value[tab.project], id: tab.id, to });
    order.value = { ...order.value, [tab.project]: ids };
  };

  // A store does not know where its caller stands, so a failure comes back as its sentence for the caller to place.
  const closeServed = (tab: DockTab): Promise<string | undefined> =>
    failureOf(
      () => closeTab(tab.id),
      (error) => failLine(error, `${labelOf(tab)} didn't close.`),
    );

  const close = async (tab: DockTab): Promise<string | undefined> => {
    const mine = tabsOf(tab.project, toolOf(tab));
    const at = mine.findIndex((one) => one.id === tab.id);
    const next = mine[at + 1] ?? mine[at - 1];
    const wasShown = shownOf(tab.project, toolOf(tab))?.id === tab.id;
    const failed = tab.task ? undefined : await closeServed(tab);
    if (failed) return failed;
    if (tab.task) agents.close(tab);
    if (wasShown && next) pick(next);
    return undefined;
  };

  const shellIn = ({ folder, key: project }: DockProject): Promise<DockTab> =>
    startShell({ project, ...filled({ folder }), ...size.value });

  const openShell = async (where: DockProject): Promise<void> => {
    added(await shellIn(where));
  };

  // The dock shows only the project in front, so attaching another project's conversation goes to it, as any pick does.
  const attach = async (key: string, typed?: string): Promise<void> => {
    const where = projectOf(key);
    added(await startSession({ project: where.key, key, ...size.value, ...filled({ typed }) }));
    if (where.key !== front.value.key) await navigateTo(`/c/${key}`);
  };

  const openAgentShell = async (key: string, id: string): Promise<string | undefined> => {
    const tab = await agents.reveal(key, id);
    if (!tab) return "That shell has no output left.";
    open(tab);
    return undefined;
  };

  // A shell is named after what runs in it, so one named after itself only shows its prompt.
  const isBusy = ({ kind, status, title }: DockTab): boolean =>
    kind === "run" ? status === "running" : kind === "shell" && !PROMPTS.test(title);
  const busy = computed(() => held.value.filter(isBusy).length);

  const holds = (key: string): boolean => held.value.some((one) => one.key === key);

  return {
    added,
    attach,
    busy,
    canRun,
    close,
    front,
    heard,
    height,
    held,
    holds,
    isOpen,
    isQuiet,
    isReady,
    labelOf,
    load,
    move,
    open,
    openAgentShell,
    openShell,
    place,
    press,
    runs,
    sessionOf,
    shellIn,
    shown,
    size,
    tabs,
    tool,
  };
});
