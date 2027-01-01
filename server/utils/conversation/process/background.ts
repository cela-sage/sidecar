import z from "zod";
import type {
  BackgroundTask,
  LiveWorkflow,
  RunAgent,
  RunPhase,
  StopDone,
  TaskRow,
  WorkflowList,
  WorkflowRun,
} from "../../../../shared/types/conversation/background.ts";
import type { RunningKind, RunningRow } from "../../../../shared/types/conversation/turn/state.ts";
import { filled } from "../../../../shared/utils/filled.ts";
import { Asked } from "../../question/record.ts";
import { EndedShells } from "./ended-shell.ts";
import { jobStateOfKey } from "../list/jobs.ts";
import { WorkflowRuns } from "./workflow-run.ts";

const STOPS_MS = 15_000;

const Fan = z.object({
  id: z.string(),
  kind: z.string(),
  label: z.string().default(""),
  group: z.string().optional(),
  startedAt: z.number().optional(),
  doneAt: z.number().optional(),
});
type Fan = z.infer<typeof Fan>;

const Job = z.object({
  fan: z.array(Fan).optional(),
  inFlight: z
    .object({
      drainableMonitors: z.number().optional(),
      kinds: z.array(z.string()).optional(),
      tasks: z.number().optional(),
    })
    .optional(),
  sessionId: z.string().optional(),
  resumeSessionId: z.string().optional(),
  tempo: z.string().optional(),
});

const Told: z.ZodType<BackgroundTask[]> = z.array(
  z.object({
    id: z.string(),
    type: z.string(),
    status: z.string(),
    description: z.string(),
    command: z.string().optional(),
    name: z.string().optional(),
  }),
);

const told = new Map<string, BackgroundTask[]>();
const stopped = new Map<string, Set<string>>();

// Only the Stop hook carries a task's description and a workflow's id and name, so they arrive when a turn ends.
const heard = (key: string, tasks: unknown): void => {
  const parsed = Told.safeParse(tasks);
  if (parsed.success) told.set(key, parsed.data);
};

const jobOf = (key: string): z.infer<typeof Job> => Job.safeParse(jobStateOfKey(key)).data ?? {};

const spanOf = (rows: Fan[], now: number): number => {
  const starts = rows.flatMap((one) => one.startedAt ?? []);
  if (!starts.length) return 0;
  const isOpen = rows.some((one) => !one.doneAt);
  return (isOpen ? now : Math.max(...rows.map((one) => one.doneAt ?? 0))) - Math.min(...starts);
};

const isStopped = (key: string, id: string): boolean => !!stopped.get(key)?.has(id);

const tasksOf = (key: string): TaskRow[] => {
  const now = Date.now();
  const known = told.get(key) ?? [];
  const rows = new Map<string, Omit<TaskRow, "isStopped">>();
  const launched = EndedShells.of(key);
  for (const one of launched) {
    const { id, command, description, startedAt, doneAt } = one;
    rows.set(id, { id, command, description, isRunning: false, ms: doneAt ? doneAt - startedAt : 0 });
  }
  for (const one of (jobOf(key).fan ?? []).filter((fan) => fan.kind === "shell")) {
    const launch = launched.find((shell) => shell.id === one.id);
    if (!launch) continue;
    const { id, startedAt, doneAt } = one;
    const { command, description } = launch;
    rows.set(id, { id, command, description, isRunning: !doneAt, ms: (doneAt ?? now) - (startedAt ?? now) });
  }
  return [...rows.values()]
    .map((row): TaskRow => {
      const description = known.find((task) => task.id === row.id)?.description ?? row.description;
      return { ...row, isStopped: isStopped(key, row.id), ...filled({ description }) };
    })
    .toSorted((a, b) => Number(b.isRunning) - Number(a.isRunning));
};

const settledTasksOf = async (key: string): Promise<TaskRow[]> => {
  await EndedShells.settled(key);
  return tasksOf(key);
};

const stateOf = (row: Fan, isStopped: boolean): RunAgent["state"] => {
  if (row.doneAt) return "done";
  return isStopped ? "stopped" : "running";
};

export interface BackgroundPhasesOptions {
  rows: Fan[];
  isStopped: boolean;
  now: number;
}

const phasesOf = ({ rows, isStopped, now }: BackgroundPhasesOptions): RunPhase[] =>
  [...Map.groupBy(rows, (one) => one.group ?? "")].map(([title, agents]) => ({
    title,
    ms: spanOf(agents, now),
    agents: agents.map((one): RunAgent => ({
      label: one.label,
      state: stateOf(one, isStopped),
      ...(one.startedAt ? { ms: (one.doneAt ?? now) - one.startedAt } : {}),
    })),
  }));

// The fan keeps a finished run's agents, and one that a Stop cut short never gets a doneAt, so a run file closes all of them.
const liveAgents = (job: z.infer<typeof Job>, earlier: WorkflowRun[]): Fan[] => {
  const own = earlier.filter((one) => one.session === job.resumeSessionId || one.session === job.sessionId);
  const endedAt = Math.max(0, ...own.map((one) => one.at + one.ms));
  return (job.fan ?? []).filter((one) => one.kind === "workflow" && (one.startedAt ?? 0) > endedAt);
};

export interface BackgroundLiveOptions {
  key: string;
  earlier: WorkflowRun[];
  now?: number;
}

const liveOf = ({ key, earlier, now = Date.now() }: BackgroundLiveOptions): LiveWorkflow[] => {
  const job = jobOf(key);
  const rows = liveAgents(job, earlier);
  const isRunning = !!job.inFlight?.kinds?.includes("local_workflow") && rows.some((one) => !one.doneAt);
  const halted = stopped.get(key);
  const ended = new Set(earlier.map((one) => one.taskId));
  const flows = (told.get(key) ?? []).filter(
    (one) =>
      one.type === "workflow" && !ended.has(one.id) && (halted?.has(one.id) || (isRunning && one.status === "running")),
  );
  const drawn = { agents: rows.length, ms: spanOf(rows, now) };
  if (!flows.length)
    return isRunning ? [{ ...drawn, isStopped: false, phases: phasesOf({ rows, isStopped: false, now }) }] : [];
  return flows.map((flow, at): LiveWorkflow => {
    const isStopped = !!halted?.has(flow.id);
    return {
      isStopped,
      taskId: flow.id,
      summary: flow.description,
      ...filled({ name: flow.name }),
      ...(at ? { agents: 0, ms: 0, phases: [] } : { ...drawn, phases: phasesOf({ rows, isStopped, now }) }),
    };
  });
};

const flowsOf = (key: string): LiveWorkflow[] => {
  const isFlow = (one: { kind?: string; type?: string }): boolean => (one.type ?? one.kind) === "workflow";
  const hasFlow = !!told.get(key)?.some(isFlow) || !!jobOf(key).fan?.some(isFlow);
  return hasFlow ? liveOf({ key, earlier: WorkflowRuns.earlierOf(key) }) : [];
};

export interface BackgroundRowOptions {
  fan: Fan;
  kind: RunningKind;
  canStop: boolean;
}

const runningRow = ({ fan, kind, canStop }: BackgroundRowOptions): RunningRow => ({
  id: fan.id,
  kind,
  name: fan.label,
  canStop,
  ...filled({ startedAt: fan.startedAt }),
});

// A workflow agent has no id TaskStop takes, so its row stops nothing and its workflow stops from /workflows.
const runningOf = (key: string): RunningRow[] => {
  const job = jobOf(key);
  const halted = stopped.get(key);
  const live = (job.fan ?? []).filter((one) => !one.doneAt && !halted?.has(one.id));
  const isFlowing = live.some((one) => one.kind === "workflow") && !!job.inFlight?.kinds?.includes("local_workflow");
  const flow = isFlowing ? liveAgents(job, WorkflowRuns.earlierOf(key)).filter((one) => !one.doneAt) : [];
  return [
    ...live.filter((one) => one.kind === "agent").map((fan) => runningRow({ fan, kind: "agent", canStop: true })),
    ...flow.map((fan) => runningRow({ fan, kind: "agent", canStop: false })),
    ...live.filter((one) => one.kind === "shell").map((fan) => runningRow({ fan, kind: "shell", canStop: true })),
  ];
};

/** Whether something runs in the conversation's own process, and so ends with it. */
const isBusy = (key: string): boolean => {
  const { drainableMonitors = 0, tasks = 0 } = jobOf(key).inFlight ?? {};
  return tasks + drainableMonitors > 0 || runningOf(key).length > 0 || flowsOf(key).some(({ isStopped }) => !isStopped);
};

const isOnlyScripts = (key: string): boolean => {
  const { inFlight, tempo } = jobOf(key);
  const kinds = inFlight?.kinds ?? [];
  return tempo === "idle" && !!kinds.length && kinds.every((kind) => kind === "local_bash");
};

const leftOf = async (key: string): Promise<string | undefined> => {
  const [left] = runningOf(key);
  if (!left) return undefined;
  if (left.kind === "agent") return "Wait for what it handed off";
  const { description } = (await settledTasksOf(key)).find(({ id }) => id === left.id) ?? {};
  return description ?? "Run a script";
};

/** Stops every script a conversation has running, which would go on without it. */
const stopScripts = async (key: string): Promise<void> => {
  const scripts = runningOf(key).filter(({ kind }) => kind === "shell");
  await Promise.all(
    scripts.map(async ({ id, name }) => {
      const { deny } = await stop(key, id);
      if (deny) console.error(`[tasks] ${key} left "${name}" running: ${deny}`);
    }),
  );
};

const workflowsOf = (key: string): WorkflowList => {
  const earlier = WorkflowRuns.earlierOf(key);
  return { live: liveOf({ key, earlier }), earlier };
};

const StopAnswer: z.ZodType<StopDone> = z.object({ deny: z.string().optional() });

const stop = async (key: string, id: string): Promise<StopDone> => {
  const { answer } = await Asked.session({
    key,
    name: "sidecar-task-stop",
    args: id,
    schema: StopAnswer,
    waitsMs: STOPS_MS,
  });
  if (!answer) return { deny: "This conversation did not answer" };
  if (!answer.deny) stopped.set(key, new Set([...(stopped.get(key) ?? []), id]));
  return answer;
};

export const Background = {
  flowsOf,
  heard,
  isBusy,
  isOnlyScripts,
  isStopped,
  leftOf,
  runningOf,
  settledTasksOf,
  stop,
  stopScripts,
  tasksOf,
  workflowsOf,
};
