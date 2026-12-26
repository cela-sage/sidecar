import { useEventListener } from "@vueuse/core";
import type { DockKind, DockSize, DockTab } from "~~/shared/types/dock";
import type { Project } from "~~/shared/types/workstream/state";
import type { OrgConversation } from "~/utils/org/seat";

export type DockTool = "terminal" | "run" | "claude";

const TOOL_OF: Record<DockKind, DockTool> = { shell: "terminal", run: "run", session: "claude" };

export interface DockProject {
  key: string;
  name: string;
  folder?: string;
  project?: Project;
  tint?: string;
}

const NO_PROJECT = "none";
const PROMPTS = /^-?(bash|fish|sh|zsh)$/;

// A tab another window follows with stays that window's, so this one mounts no screen that would answer or resize it, unless both show that conversation.
export const $dock = defineStore(() => {
  const sidecar = $sidecar();
  const task = $task();
  const tree = useOrgTree();
  const router = useRouter();
  const agents = $agentShells();
  const isReady = computed(() => sidecar.ready && task.projects.length > 0);
  void task.loadProjects();
  const { height, isOpen, order, tool } = toRefs($saved().dock);
  const thisWindow = crypto.randomUUID();
  const all = ref<DockTab[]>([]);
  const tabs = computed(() =>
    all.value.filter(
      (one) => !one.window || one.window === thisWindow || one.key === router.currentRoute.value.params.key,
    ),
  );
  const every = computed(() => [...tabs.value, ...agents.tabs]);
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
  const ticket = $ticket();
  const routed = (): string => String(router.currentRoute.value.params.key ?? "");
  const isFacing = computed(() => !ticket.project && !task.slug && !!routed());
  const home = computed((): DockProject => (bar.project ? groupOf(bar.project.key) : projectOf(routed())));
  const front = computed((): DockProject => (tool.value === "claude" ? projectOf(routed()) : home.value));

  const toolOf = (tab: DockTab): DockTool => TOOL_OF[tab.kind];

  const slotOf = (project: string, of: DockTool): string => `${of}:${project}`;

  const tabsOf = (project: string, of: DockTool): DockTab[] =>
    Order.arranged({
      items: every.value.filter((one) => one.project === project && toolOf(one) === of),
      saved: order.value[project],
      idOf: (one) => one.id,
    });

  const shownOf = (project: string, of: DockTool): DockTab | undefined => {
    const theirs = tabsOf(project, of);
    return theirs.find((one) => one.id === picked.value[slotOf(project, of)]) ?? theirs[0];
  };

  const show = (tab: DockTab): void => {
    picked.value = { ...picked.value, [slotOf(tab.project, toolOf(tab))]: tab.id };
  };

  const pick = (tab: DockTab): void => {
    isQuiet.value = false;
    show(tab);
  };

  const open = (of: DockTool, tab?: DockTab): void => {
    if (tab) pick(tab);
    tool.value = of;
    isOpen.value = true;
  };

  const place = (tab: DockTab): void => {
    all.value = [...all.value.filter((one) => one.id !== tab.id), tab];
    show(tab);
  };

  const added = (tab: DockTab): void => {
    place(tab);
    open(toolOf(tab), tab);
  };

  const sessionOf = (tab: DockTab): OrgConversation | undefined =>
    tab.key ? Org.placeOf(tree.value, tab.key)?.row : undefined;

  const labelOf = (tab: DockTab): string =>
    tab.kind === "session" ? (sessionOf(tab)?.name ?? tab.key ?? tab.title) : tab.title;

  const { refresh } = useApi(api.dock.list, { immediate: false });
  const { run: closeTab } = useAction(api.dock.close);
  const { run: leaveTab } = useAction(api.dock.leave);
  const { run: startSession } = useAction(api.dock.session);
  const { run: startShell } = useAction(api.dock.shell);

  const hold = (next: DockTab[]): void => {
    all.value = next;
    const alive = new Set([...next, ...agents.tabs].map((one) => one.id));
    order.value = Object.fromEntries(
      Object.entries(order.value)
        .map(([project, ids]): [string, string[]] => [project, ids.filter((id) => alive.has(id))])
        .filter(([, ids]) => ids.length),
    );
  };

  const load = async (): Promise<void> => {
    hold((await refresh()) ?? all.value);
  };

  // A prompt can echo a pasted secret, so a failed run's lines stay out of the event log and come from the server.
  const heard = (next: { tabs: DockTab[] }): void => {
    const known = new Map(all.value.map((one) => [one.id, one]));
    const wasFailed = (one: DockTab): boolean => known.get(one.id)?.status === "failed";
    hold(
      next.tabs.map((one) =>
        one.status === "failed" && wasFailed(one) ? { ...one, failing: known.get(one.id)?.failing } : one,
      ),
    );
    if (next.tabs.some((one) => one.status === "failed" && !wasFailed(one))) void load();
  };

  const move = (tab: DockTab, to: number): void => {
    const shown = tabsOf(tab.project, toolOf(tab)).map((one) => one.id);
    const ids = Order.placed({ shown, saved: order.value[tab.project], id: tab.id, to });
    order.value = { ...order.value, [tab.project]: ids };
  };

  // A store does not know where its caller stands, so a failure comes back as its sentence for the caller to place.
  const closeServed = (tab: DockTab): Promise<string | undefined> =>
    failureOf(
      () => closeTab(tab.id),
      (error) => failLine(error, `${tab.title} didn't close.`),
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

  const follow = (key: string): Promise<DockTab> =>
    startSession({ project: projectOf(key).key, key, window: thisWindow, ...size.value });

  const letGo = async (tab: DockTab): Promise<void> => {
    hold(all.value.filter((one) => one.id !== tab.id));
    await closeTab(tab.id).catch((error: unknown) => console.error(`[dock] could not let go of ${tab.key}`, error));
  };

  // No other window may let go of this one's tab, so it goes as this window closes, and a reload attaches anew.
  const letGoOfMine = (): void => {
    for (const tab of all.value) if (tab.window === thisWindow) void leaveTab(tab.id);
  };
  useEventListener(window, "pagehide", letGoOfMine);

  // The dock shows only the project in front, so attaching another project's conversation goes to it, as any pick does.
  const attach = async (key: string, typed?: string): Promise<void> => {
    const where = projectOf(key);
    added(await startSession({ project: where.key, key, ...size.value, ...filled({ typed }) }));
    const front = String(router.currentRoute.value.params.key ?? "");
    if (where.key !== projectOf(front).key) await navigateTo(`/c/${key}`);
  };

  const openAgentShell = async (key: string, id: string): Promise<string | undefined> => {
    const tab = await agents.reveal(key, id);
    if (!tab) return "That shell has no output left.";
    open("run", tab);
    return undefined;
  };

  // A shell is named after what runs in it, so one named after itself only shows its prompt.
  const isBusy = ({ kind, status, title }: DockTab): boolean =>
    kind === "run" ? status === "running" : kind === "shell" && !PROMPTS.test(title);
  const busy = computed(() => all.value.filter(isBusy).length);

  const holds = (key: string): boolean => tabs.value.some((one) => one.key === key);

  const toggle = (): void => {
    isOpen.value = !isOpen.value;
  };

  return {
    added,
    attach,
    busy,
    close,
    follow,
    front,
    groupOf,
    heard,
    height,
    holds,
    home,
    isFacing,
    isOpen,
    isQuiet,
    isReady,
    labelOf,
    letGo,
    load,
    move,
    open,
    openAgentShell,
    openShell,
    pick,
    place,
    projectOf,
    sessionOf,
    shellIn,
    show,
    shownOf,
    size,
    tabs,
    tabsOf,
    thisWindow,
    toggle,
    tool,
  };
});
