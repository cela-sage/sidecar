export interface BackgroundTask {
  id: string;
  type: string;
  status: string;
  description: string;
  command?: string;
  name?: string;
}

export type RunLook = "running" | "completed" | "failed" | "killed";

export interface RunAgent {
  label: string;
  state: "running" | "done" | "stopped";
  ms?: number;
}

export interface RunPhase {
  title: string;
  agents: RunAgent[];
  ms?: number;
}

export interface WorkflowRun {
  id: string;
  session: string;
  taskId?: string;
  name: string;
  summary: string;
  look: RunLook;
  at: number;
  agents: number;
  ms: number;
  phases: RunPhase[];
  error?: string;
}

export interface LiveWorkflow {
  taskId?: string;
  name?: string;
  summary?: string;
  isStopped: boolean;
  agents: number;
  ms: number;
  phases: RunPhase[];
}

export interface WorkflowList {
  live: LiveWorkflow[];
  earlier: WorkflowRun[];
}

export interface TaskRow {
  id: string;
  command: string;
  description?: string;
  isRunning: boolean;
  isStopped: boolean;
  ms: number;
}

export interface StopDone {
  deny?: string;
}

export type TaskEnding = { kind: "exited"; code: number } | { kind: "killed"; isStopped: boolean };

export interface TaskOutput {
  text: string;
  size: number;
  ending?: TaskEnding;
}
