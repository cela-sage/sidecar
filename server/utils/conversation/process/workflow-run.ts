import { homedir } from "node:os";
import { join } from "node:path";
import z from "zod";
import { listDir, readTextSafe } from "../../../../lib/file.ts";
import type { RunAgent, RunLook, RunPhase, WorkflowRun } from "../../../../shared/types/conversation/background.ts";
import { cwdOf } from "../../file/tree.ts";
import { folderSlug, projectsHome } from "../list/paths.ts";

const EARLIER_MAX = 50;
const SUMMARY_CHARS = 200;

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

export const WorkflowRuns = { earlierOf };
