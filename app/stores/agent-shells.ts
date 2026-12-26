import { mapValues, omit } from "es-toolkit";
import type { TaskRow } from "~~/shared/types/conversation/background";
import type { DockTab } from "~~/shared/types/dock";
import type { AgentFace } from "~~/shared/types/conversation/status";
import type { Role } from "~~/shared/types/workstream/state";
import type { ShellPin } from "~/utils/background-shell";
import type { OrgConversation } from "~/utils/org/seat";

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

interface Opened {
  key: string;
  task: TaskRow;
  pin?: ShellPin;
}

// Agents start shells all day, so one has a tab only from the moment the user opens it until they close it.
// Claude Code drops an ended shell from the job once the agent is told, so its tab keeps the last row it had.
export const $agentShells = defineStore(() => {
  const tree = useOrgTree();
  const toasts = $toasts();
  const opened = ref<Record<string, Opened>>({});
  const stopping = ref<string[]>([]);

  const seats = computed(() =>
    tree.value.projects.flatMap((group) => Org.rowsOf(group).map((row) => ({ row, project: group.project.key }))),
  );
  const isGone = (row: OrgConversation): boolean => Org.presenceOf(row) === "offline" || row.mark === "archived";

  const shells = computed((): AgentShellOf[] =>
    Object.entries(opened.value).flatMap(([id, { key, task }]) => {
      const seat = seats.value.find(({ row }) => row.key === key);
      if (!seat) return [];
      const { project, row } = seat;
      return {
        id,
        key,
        project,
        task,
        agent: row.agent?.name ?? row.name,
        ...filled({ face: row.agent }),
        role: row.role,
        isRunning: task.isRunning && !isGone(row),
      };
    }),
  );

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

  const { run: readShells } = useAction(api.background.shells);
  const { run: readTasks } = useAction(api.background.tasks);
  const { run: readOutput } = useAction(api.background.output);
  const { run: sendStop } = useAction(api.background.stop);

  const heard = (key: string, listed: TaskRow[]): void => {
    opened.value = mapValues(opened.value, (one) =>
      one.key === key ? { ...one, task: AgentShell.nextOf({ ...one, listed }) } : one,
    );
  };

  const pull = async (keys: string[]): Promise<void> => {
    const got = await readShells(keys).catch(() => undefined);
    if (got) for (const key of keys) heard(key, got[key] ?? []);
  };

  const follow = useKeyReads("background.changed", pull);

  const shellOf = (tab: DockTab): AgentShellOf | undefined => shells.value.find((one) => one.id === tab.id);

  // The tab shows the run that was asked for until a newer run of the command starts. It answers undefined only for a row
  // the list lacks or an output the route answers 404 for, and any other failed read throws so the caller can say it failed.
  const reveal = async (key: string, id: string): Promise<DockTab | undefined> => {
    const got = await readTasks(key);
    const task = got.find((one) => one.id === id);
    if (!task) return undefined;
    const output = await readOutput({ from: PAST_THE_END, id, key }).catch((error: unknown) => {
      if (isNotFound(error)) return undefined;
      throw error;
    });
    if (!output) return undefined;
    const tabId = AgentShell.idOf(key, task.command);
    const newest = AgentShell.latestOf(got, task.command);
    opened.value = {
      ...opened.value,
      [tabId]: { key, task, ...filled({ pin: newest && { task: id, newest: newest.id } }) },
    };
    follow([key]);
    return tabs.value.find((one) => one.id === tabId);
  };

  const stop = async ({ id, key, task }: AgentShellOf): Promise<void> => {
    stopping.value = [...stopping.value, id];
    const { deny } = await sendStop({ id: task.id, key }).catch((error: unknown) => ({
      deny: failReason(error) ?? "It did not stop",
    }));
    stopping.value = stopping.value.filter((one) => one !== id);
    if (deny) toasts.show(deny, "destructive");
    await pull([key]);
  };

  const close = (tab: DockTab): void => {
    opened.value = omit(opened.value, [tab.id]);
  };

  return { close, reveal, shellOf, stop, stopping, tabs };
});
