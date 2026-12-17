import { useIntervalFn } from "@vueuse/core";
import type { StopDone, TaskOutput, TaskRow } from "~~/shared/types/conversation/background";
import type { DockTab } from "~~/shared/types/dock";
import type { AgentFace } from "~~/shared/types/conversation/status";
import type { Role } from "~~/shared/types/workstream/state";
import type { ShellPin } from "~/utils/background-shell";
import type { OrgConversation } from "~/utils/org/seat";

const POLL_MS = 3000;
const PAST_THE_END = Number.MAX_SAFE_INTEGER;

export interface AgentShellOf {
  id: string;
  key: string;
  project: string;
  task: TaskRow;
  agent: string;
  face?: AgentFace;
  role: Role | undefined;
  isRunning: boolean;
}

// A shell the page saw run keeps its tab once it ends, so history from before the page loaded never piles up as tabs.
// Claude Code drops an ended shell from the job once the agent is told, so a kept tab keeps its last row until it is closed.
export const $agentShells = defineStore(() => {
  const tree = useOrgTree();
  const chrome = useChrome();
  const rows = shallowRef<Record<string, TaskRow[]>>({});
  const kept = ref<string[]>([]);
  const stopping = ref<string[]>([]);
  const pinned = ref<Record<string, ShellPin>>({});
  const lasts = ref<Record<string, { key: string; task: TaskRow }>>({});

  const seats = computed(() =>
    tree.value.projects.flatMap((group) => Org.rowsOf(group).map((row) => ({ row, project: group.project.key }))),
  );
  const isGone = (row: OrgConversation): boolean => Org.presenceOf(row) === "offline" || row.mark === "archived";
  const polled = computed(() => seats.value.filter(({ row }) => !isGone(row)).map(({ row }) => row.key));

  const rowsOf = (key: string): TaskRow[] => {
    const listed = rows.value[key] ?? [];
    const dropped = kept.value.flatMap((id) => {
      const last = lasts.value[id];
      return last?.key === key && !listed.some((one) => one.command === last.task.command)
        ? [{ ...last.task, isRunning: false }]
        : [];
    });
    return [...listed, ...dropped];
  };

  const latestOf = (key: string): TaskRow[] =>
    AgentShell.latestOf(rowsOf(key), (command) => pinned.value[AgentShell.idOf(key, command)]);

  const remember = (key: string, listed: TaskRow[]): void => {
    const next = AgentShell.latestOf(listed).flatMap((task) => {
      const id = AgentShell.idOf(key, task.command);
      return task.isRunning || kept.value.includes(id) ? [[id, { key, task }] as const] : [];
    });
    if (next.length) lasts.value = { ...lasts.value, ...Object.fromEntries(next) };
  };

  const every = computed((): AgentShellOf[] =>
    seats.value.flatMap(({ row, project }) =>
      latestOf(row.key).map((task) => ({
        id: AgentShell.idOf(row.key, task.command),
        key: row.key,
        project,
        task,
        agent: row.agent?.name ?? row.name,
        ...(row.agent ? { face: row.agent } : {}),
        role: row.role,
        isRunning: task.isRunning && !isGone(row),
      })),
    ),
  );

  const shells = computed(() => every.value.filter((one) => one.isRunning || kept.value.includes(one.id)));

  const tabs = computed((): DockTab[] =>
    shells.value.map((one) => ({
      id: one.id,
      project: one.project,
      kind: "run",
      title: AgentShell.titleOf(one.task.command),
      task: one.task.id,
      ...(one.isRunning ? { status: "running" } : {}),
    })),
  );

  const keep = (ids: string[]): void => {
    const fresh = ids.filter((id) => !kept.value.includes(id));
    if (fresh.length) kept.value = [...kept.value, ...fresh];
  };

  watch(every, (now) => keep(now.filter((one) => one.isRunning).map((one) => one.id)));

  const pull = async (): Promise<void> => {
    const asked = polled.value;
    if (!asked.length) return;
    const got = await $fetch<Record<string, TaskRow[]>>("/api/background/shells", {
      query: { keys: asked.join(",") },
    }).catch(() => undefined);
    if (!got) return;
    for (const key of asked) remember(key, got[key] ?? []);
    rows.value = { ...rows.value, ...Object.fromEntries(asked.map((key) => [key, got[key] ?? []])) };
  };

  useIntervalFn(() => void pull(), POLL_MS, { immediateCallback: true });

  const shellOf = (tab: DockTab): AgentShellOf | undefined => shells.value.find((one) => one.id === tab.id);

  // /tasks lists every shell a conversation started, so an ended one is read afresh, its closed tab comes back, and the
  // tab shows the run that was asked for until a newer run of the command starts. It answers undefined only for a row the
  // list lacks or an output the route answers 404 for, and any other failed read throws so the caller can say it failed.
  const reveal = async (key: string, id: string): Promise<DockTab | undefined> => {
    const base = `/api/sessions/${encodeURIComponent(key)}/background`;
    const got = await $fetch<TaskRow[]>(`${base}/tasks`);
    const task = got.find((one) => one.id === id);
    if (!task) return undefined;
    const output = await $fetch<TaskOutput>(`${base}/${encodeURIComponent(id)}/output`, {
      query: { from: PAST_THE_END },
    }).catch((error: unknown) => {
      if (isNotFound(error)) return undefined;
      throw error;
    });
    if (!output) return undefined;
    const tabId = AgentShell.idOf(key, task.command);
    const newest = AgentShell.latestOf(got).find((one) => one.command === task.command);
    remember(key, got);
    rows.value = { ...rows.value, [key]: got };
    if (newest) pinned.value = { ...pinned.value, [tabId]: { task: id, newest: newest.id } };
    keep([tabId]);
    return tabs.value.find((one) => one.id === tabId);
  };

  const stop = async ({ id, key, task }: AgentShellOf): Promise<void> => {
    stopping.value = [...stopping.value, id];
    const url = `/api/sessions/${encodeURIComponent(key)}/background/${encodeURIComponent(task.id)}/stop`;
    const { deny } = await $fetch<StopDone>(url, { method: "POST" }).catch((error: unknown) => ({
      deny: failReason(error) ?? "It did not stop",
    }));
    stopping.value = stopping.value.filter((one) => one !== id);
    if (deny) chrome.toast(deny, "destructive");
    await pull();
  };

  const close = (tab: DockTab): void => {
    kept.value = kept.value.filter((id) => id !== tab.id);
    pinned.value = Object.fromEntries(Object.entries(pinned.value).filter(([one]) => one !== tab.id));
  };

  return { close, reveal, shellOf, shells, stop, stopping, tabs };
});
