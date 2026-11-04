import { useEventListener, useLocalStorage } from "@vueuse/core";
import type { DockKind, DockSize, DockTab } from "~~/shared/types/dock";
import type { Project } from "~~/shared/types/task";
import type { OrgConversation } from "~/utils/org";

const DOCK_TOOLS = ["terminal", "run", "claude"] as const;
export type DockTool = (typeof DOCK_TOOLS)[number];

const TOOL_OF: Record<DockKind, DockTool> = { shell: "terminal", run: "run", session: "claude" };

export interface DockProject {
  key: string;
  name: string;
  folder?: string;
  project?: Project;
  tint?: string;
}

const NO_PROJECT = "none";

export const $dock = defineStore(() => {
  const sc = useSidecar();
  const task = $task();
  const tree = useOrgTree();
  const router = useRouter();
  const chrome = useChrome();
  // Before both lists land, a conversation reads as No project, and its shell would open in the wrong folder.
  const isReady = computed(() => sc.ready.value && task.projects.length > 0);
  void task.loadProjects();
  const isOpen = useLocalStorage("sc:dock-open", false);
  const tool = useLocalStorage<DockTool>("sc:dock-tool", "terminal");
  const height = useLocalStorage("sc:dock-height", 300);
  const order = useLocalStorage<Record<string, string[]>>("sc:dock-order", {});
  const thisWindow = crypto.randomUUID();
  const all = ref<DockTab[]>([]);
  // A tab another window follows with stays that window's, so this one mounts no screen that would answer or resize it, unless both show that conversation.
  const tabs = computed(() =>
    all.value.filter(
      (one) => !one.window || one.window === thisWindow || one.key === router.currentRoute.value.params.key,
    ),
  );
  const picked = ref<Record<string, string>>({});
  const size = ref<DockSize>({ cols: 100, rows: 16 });
  // A move between conversations leaves the keyboard where it is, so typing meant for the composer never lands in an agent's terminal.
  const isQuiet = ref(false);

  const projectOf = (key: string): DockProject => {
    const group = Org.placeOf(tree.value, key)?.group;
    if (group) {
      const { project, tint } = group;
      return { key: project.key, name: project.name, folder: project.folder, project, tint };
    }
    const cwd = sc.sessions.value.find((one) => one.key === key)?.cwd;
    return { key: NO_PROJECT, name: "No project", ...(cwd ? { folder: cwd } : {}) };
  };

  const groupOf = (project: string): DockProject => {
    const group = tree.value.projects.find((one) => one.project.key === project);
    return group
      ? { key: project, name: group.project.name, project: group.project, tint: group.tint }
      : { key: project, name: project === NO_PROJECT ? "No project" : project };
  };

  const toolOf = (tab: DockTab): DockTool => TOOL_OF[tab.kind];

  const slotOf = (project: string, of: DockTool): string => `${of}:${project}`;

  const tabsOf = (project: string, of: DockTool): DockTab[] =>
    Order.arranged({
      items: tabs.value.filter((one) => one.project === project && toolOf(one) === of),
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
    const alive = new Set(next.map((one) => one.id));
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

  const close = async (tab: DockTab): Promise<void> => {
    const mine = tabsOf(tab.project, toolOf(tab));
    const at = mine.findIndex((one) => one.id === tab.id);
    const next = mine[at + 1] ?? mine[at - 1];
    const wasShown = shownOf(tab.project, toolOf(tab))?.id === tab.id;
    const isClosed = await $fetch(`/api/dock/${encodeURIComponent(tab.id)}/close`, { method: "POST" })
      .then(() => true)
      .catch((error: unknown) => {
        chrome.toast(failReason(error) ?? `${tab.title} didn't close`, "destructive");
        return false;
      });
    if (isClosed && wasShown && next) pick(next);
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
  useEventListener(window, "pagehide", () => {
    for (const tab of all.value) if (tab.window === thisWindow) navigator.sendBeacon(closeUrl(tab));
  });

  // The dock shows only the project in front, so attaching another project's conversation goes to it, as any pick does.
  const attach = async (key: string, typed?: string): Promise<void> => {
    const where = projectOf(key);
    const body = { project: where.key, key, ...size.value, ...(typed ? { typed } : {}) };
    added(await $fetch<DockTab>("/api/dock/session", { method: "POST", body }));
    const front = String(router.currentRoute.value.params.key ?? "");
    if (where.key !== projectOf(front).key) await navigateTo(`/c/${key}`);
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
    groupOf,
    heard,
    height,
    holds,
    isOpen,
    isQuiet,
    isReady,
    labelOf,
    letGo,
    load,
    move,
    open,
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
