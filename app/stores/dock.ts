import { useLocalStorage } from "@vueuse/core";
import type { DockSize, DockTab } from "~~/shared/types/dock";
import type { Project } from "~~/shared/types/task";
import type { OrgConversation } from "~/utils/org";

export const DOCK_TOOLS = ["terminal", "run"] as const;
export type DockTool = (typeof DOCK_TOOLS)[number];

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
  const tabs = ref<DockTab[]>([]);
  const picked = ref<Record<string, string>>({});
  const size = ref<DockSize>({ cols: 100, rows: 16 });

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

  const toolOf = (tab: DockTab): DockTool => (tab.kind === "run" ? "run" : "terminal");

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

  const pick = (tab: DockTab): void => {
    picked.value = { ...picked.value, [slotOf(tab.project, toolOf(tab))]: tab.id };
  };

  const open = (of: DockTool, tab?: DockTab): void => {
    if (tab) pick(tab);
    tool.value = of;
    isOpen.value = true;
  };

  const added = (tab: DockTab): void => {
    tabs.value = [...tabs.value.filter((one) => one.id !== tab.id), tab];
    open(toolOf(tab), tab);
  };

  const sessionOf = (tab: DockTab): OrgConversation | undefined =>
    tab.key ? Org.placeOf(tree.value, tab.key)?.row : undefined;

  const labelOf = (tab: DockTab): string =>
    tab.kind === "session" ? (sessionOf(tab)?.name ?? tab.key ?? tab.title) : tab.title;

  const hold = (next: DockTab[]): void => {
    tabs.value = next;
    const alive = new Set(next.map((one) => one.id));
    order.value = Object.fromEntries(
      Object.entries(order.value)
        .map(([project, ids]): [string, string[]] => [project, ids.filter((id) => alive.has(id))])
        .filter(([, ids]) => ids.length),
    );
  };

  const load = async (): Promise<void> => {
    hold(await $fetch<DockTab[]>("/api/dock").catch(() => tabs.value));
  };

  const heard = (next: { tabs: DockTab[] }): void => hold(next.tabs);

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

  const openShell = async (where: DockProject, typed?: string): Promise<void> => {
    const body = {
      project: where.key,
      ...(where.folder ? { folder: where.folder } : {}),
      ...size.value,
      ...(typed ? { typed } : {}),
    };
    added(await $fetch<DockTab>("/api/dock/shell", { method: "POST", body }));
  };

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
    groupOf,
    heard,
    height,
    holds,
    isOpen,
    isReady,
    labelOf,
    load,
    move,
    open,
    openShell,
    pick,
    projectOf,
    sessionOf,
    shownOf,
    size,
    tabs,
    tabsOf,
    toggle,
    tool,
  };
});
