import { useEventListener, useLocalStorage } from "@vueuse/core";
import type { DockKind, DockSize, DockTab } from "~~/shared/types/dock";
import type { Project } from "~~/shared/types/task";
import type { OrgConversation } from "~/utils/org";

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

// A tab another window follows with stays that window's, so this one mounts no screen that would answer or resize it, unless both show that conversation.
export const $dock = defineStore(() => {
  const sc = useSidecar();
  const task = $task();
  const tree = useOrgTree();
  const router = useRouter();
  const chrome = useChrome();
  const agents = $agentShells();
  const isReady = computed(() => sc.ready.value && task.projects.length > 0);
  void task.loadProjects();
  const isOpen = useLocalStorage("sc:dock-open", false);
  const tool = useLocalStorage<DockTool>("sc:dock-tool", "terminal");
  const height = useLocalStorage("sc:dock-height", 300);
  const order = useLocalStorage<Record<string, string[]>>("sc:dock-order", {});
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
  // A conversation of yours sits in your room, and its seat still names the project it works in.
  const projectOf = (key: string): DockProject => {
    const seated = sc.sessions.value.find((one) => one.key === key)?.seat?.project;
    const group = Org.placeOf(tree.value, key)?.group ?? tree.value.projects.find((one) => one.project.key === seated);
    if (group) {
      const { project, tint } = group;
      return { key: project.key, name: project.name, folder: project.folder, project, tint };
    }
    const cwd = sc.sessions.value.find((one) => one.key === key)?.cwd;
    return { key: NO_PROJECT, name: "No project", ...(cwd ? { folder: cwd } : {}) };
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
    hold(await $fetch<DockTab[]>("/api/dock").catch(() => all.value));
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

  const closeServed = async (tab: DockTab): Promise<boolean> => {
    try {
      await $fetch(`/api/dock/${encodeURIComponent(tab.id)}/close`, { method: "POST" });
      return true;
    } catch (error) {
      chrome.toast(failReason(error) ?? `${tab.title} didn't close`, "destructive");
      return false;
    }
  };

  const close = async (tab: DockTab): Promise<void> => {
    const mine = tabsOf(tab.project, toolOf(tab));
    const at = mine.findIndex((one) => one.id === tab.id);
    const next = mine[at + 1] ?? mine[at - 1];
    const wasShown = shownOf(tab.project, toolOf(tab))?.id === tab.id;
    if (tab.task) agents.close(tab);
    else if (!(await closeServed(tab))) return;
    if (wasShown && next) pick(next);
  };

  const shellIn = (where: DockProject): Promise<DockTab> => {
    const body = {
      project: where.key,
      ...(where.folder ? { folder: where.folder } : {}),
      ...size.value,
    };
    return $fetch<DockTab>("/api/dock/shell", { method: "POST", body });
  };

  const openShell = async (where: DockProject): Promise<void> => {
    added(await shellIn(where));
  };

  const follow = (key: string): Promise<DockTab> => {
    const body = { project: projectOf(key).key, key, window: thisWindow, ...size.value };
    return $fetch<DockTab>("/api/dock/session", { method: "POST", body });
  };

  const closeUrl = (tab: DockTab): string => `/api/dock/${encodeURIComponent(tab.id)}/close`;

  const letGo = async (tab: DockTab): Promise<void> => {
    hold(all.value.filter((one) => one.id !== tab.id));
    await $fetch(closeUrl(tab), { method: "POST" }).catch((error: unknown) =>
      console.error(`[dock] could not let go of ${tab.key}`, error),
    );
  };

  // No other window may let go of this one's tab, so it goes as this window closes, and a reload attaches anew.
  const letGoOfMine = (): void => {
    for (const tab of all.value) if (tab.window === thisWindow) navigator.sendBeacon(closeUrl(tab));
  };
  useEventListener(window, "pagehide", letGoOfMine);

  // The dock shows only the project in front, so attaching another project's conversation goes to it, as any pick does.
  const attach = async (key: string, typed?: string): Promise<void> => {
    const where = projectOf(key);
    const body = { project: where.key, key, ...size.value, ...(typed ? { typed } : {}) };
    added(await $fetch<DockTab>("/api/dock/session", { method: "POST", body }));
    const front = String(router.currentRoute.value.params.key ?? "");
    if (where.key !== projectOf(front).key) await navigateTo(`/c/${key}`);
  };

  const openAgentShell = async (key: string, id: string): Promise<void> => {
    const tab = await agents.reveal(key, id);
    if (tab) open("run", tab);
    else chrome.toast("That shell has no output left", "destructive");
  };

  const holds = (key: string): boolean => tabs.value.some((one) => one.key === key);

  const toggle = (): void => {
    isOpen.value = !isOpen.value;
  };

  return {
    added,
    attach,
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
