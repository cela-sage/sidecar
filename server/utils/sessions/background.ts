import { homedir } from "node:os";
import { join } from "node:path";
import z from "zod";
import { listDir, readTextSafe } from "../../../lib/files.ts";
import type {
  BackgroundTask,
  LiveWorkflow,
  RunAgent,
  RunLook,
  RunPhase,
  StopDone,
  TaskRow,
  WorkflowList,
  WorkflowRun,
} from "../../../shared/types/background.ts";
import type { RunningKind, RunningRow } from "../../../shared/types/turn.ts";
import { cwdOf } from "../tree/index.ts";
import { Asked } from "./asked.ts";
import { EndedShells } from "./ended-shells.ts";
import { jobStateOf } from "./jobs.ts";
import { folderSlug, projectsHome } from "./paths.ts";

const EARLIER_MAX = 50;
const SUMMARY_CHARS = 200;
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
  inFlight: z.object({ kinds: z.array(z.string()).optional() }).optional(),
  sessionId: z.string().optional(),
  resumeSessionId: z.string().optional(),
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

const Progress = z.object({
  type: z.string(),
  title: z.string().optional(),
  label: z.string().optional(),
  phaseTitle: z.string().optional(),
  state: z.string().optional(),
  durationMs: z.number().optional(),
  startedAt: z.number().optional(),
  lastProgressAt: z.number().optional(),
});

const RunFile = z.object({
  runId: z.string(),
  taskId: z.string().optional(),
  workflowName: z.string().optional(),
  summary: z.string().optional(),
  status: z.string().optional(),
  startTime: z.number().optional(),
  agentCount: z.number().optional(),
  durationMs: z.number().optional(),
  error: z.string().optional(),
  workflowProgress: z.array(Progress).optional(),
});

const told = new Map<string, BackgroundTask[]>();
const stopped = new Map<string, Set<string>>();

// Only the Stop hook carries a task's description and a workflow's id and name, so they arrive when a turn ends.
const heard = (key: string, tasks: unknown): void => {
  const parsed = Told.safeParse(tasks);
  if (parsed.success) told.set(key, parsed.data);
};

const jobOf = (key: string): z.infer<typeof Job> => Job.safeParse(jobStateOf(key)).data ?? {};

const spanOf = (rows: Fan[], now: number): number => {
  const starts = rows.flatMap((one) => one.startedAt ?? []);
  if (!starts.length) return 0;
  const isOpen = rows.some((one) => !one.doneAt);
  return (isOpen ? now : Math.max(...rows.map((one) => one.doneAt ?? 0))) - Math.min(...starts);
};

const isStopped = (key: string, id: string): boolean => !!stopped.get(key)?.has(id);

const tasksOf = (key: string, now = Date.now()): TaskRow[] => {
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
      return { ...row, isStopped: isStopped(key, row.id), ...(description ? { description } : {}) };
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
      ...(flow.name ? { name: flow.name } : {}),
      ...(at ? { agents: 0, ms: 0, phases: [] } : { ...drawn, phases: phasesOf({ rows, isStopped, now }) }),
    };
  });
};

const lookOf = (status: string | undefined): RunLook => {
  if (status === "completed") return "completed";
  return status === "failed" ? "failed" : "killed";
};

const msOf = ({ durationMs, startedAt, lastProgressAt }: z.infer<typeof Progress>): number | undefined => {
  if (durationMs) return durationMs;
  return startedAt && lastProgressAt ? lastProgressAt - startedAt : undefined;
};

const runPhases = (progress: z.infer<typeof Progress>[]): RunPhase[] => {
  const phases = new Map<string, RunAgent[]>();
  for (const entry of progress) {
    if (entry.type === "workflow_phase" && entry.title && !phases.has(entry.title)) phases.set(entry.title, []);
    if (entry.type !== "workflow_agent") continue;
    const title = entry.phaseTitle ?? "";
    const ms = msOf(entry);
    const agent: RunAgent = {
      label: entry.label ?? "",
      state: entry.state === "done" ? "done" : "stopped",
      ...(ms ? { ms } : {}),
    };
    phases.set(title, [...(phases.get(title) ?? []), agent]);
  }
  const out: RunPhase[] = [];
  for (const [title, agents] of phases) {
    if (!agents.length) continue;
    let ms = 0;
    for (const one of agents) ms += one.ms ?? 0;
    out.push({ title, agents, ms });
  }
  return out;
};

const runOf = (file: string, session: string): WorkflowRun | undefined => {
  const parsed = RunFile.safeParse(JSON.parse(readTextSafe(file) ?? "{}"));
  if (!parsed.success) return undefined;
  const { runId, taskId, workflowName, summary, status, startTime, agentCount, durationMs, error, workflowProgress } =
    parsed.data;
  return {
    id: runId,
    session,
    name: workflowName ?? runId,
    summary: (summary ?? "").slice(0, SUMMARY_CHARS),
    look: lookOf(status),
    at: startTime ?? 0,
    agents: agentCount ?? 0,
    ms: durationMs ?? 0,
    phases: runPhases(workflowProgress ?? []),
    ...(taskId ? { taskId } : {}),
    ...(error ? { error } : {}),
  };
};

const earlierOf = (key: string): WorkflowRun[] => {
  const home = join(projectsHome(), folderSlug(cwdOf(key) ?? homedir()));
  return listDir(home)
    .flatMap((session) => {
      const dir = join(home, session, "workflows");
      return listDir(dir)
        .filter((file) => file.startsWith("wf_") && file.endsWith(".json"))
        .flatMap((file) => runOf(join(dir, file), session) ?? []);
    })
    .toSorted((a, b) => b.at - a.at)
    .slice(0, EARLIER_MAX);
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
  ...(fan.startedAt ? { startedAt: fan.startedAt } : {}),
});

// A workflow agent has no id TaskStop takes, so its row stops nothing and its workflow stops from /workflows.
const runningOf = (key: string): RunningRow[] => {
  const job = jobOf(key);
  const halted = stopped.get(key);
  const live = (job.fan ?? []).filter((one) => !one.doneAt && !halted?.has(one.id));
  const isFlowing = live.some((one) => one.kind === "workflow") && !!job.inFlight?.kinds?.includes("local_workflow");
  const flow = isFlowing ? liveAgents(job, earlierOf(key)).filter((one) => !one.doneAt) : [];
  return [
    ...live.filter((one) => one.kind === "agent").map((fan) => runningRow({ fan, kind: "agent", canStop: true })),
    ...flow.map((fan) => runningRow({ fan, kind: "agent", canStop: false })),
    ...live.filter((one) => one.kind === "shell").map((fan) => runningRow({ fan, kind: "shell", canStop: true })),
  ];
};

const workflowsOf = (key: string): WorkflowList => {
  const earlier = earlierOf(key);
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

export const Background = { heard, isStopped, runningOf, settledTasksOf, stop, tasksOf, workflowsOf };
