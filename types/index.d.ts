export interface RunningTurn {
  turnId?: string;
}

export interface AgentTurn {
  id: string;
  state: "working" | "idle" | "offline";
}

export interface ShellLanding {
  id: string;
  input: string;
  ms: number;
  startedAt?: number;
  output: string;
  isStopped: boolean;
}

export interface ShellQueue {
  waiting: string[];
  landing: ShellLanding[];
}

declare module "claude-code" {
  interface PluginState {
    sidecar: {
      relayed: string[];
      queued: string[];
      notes: string[];
      running: RunningTurn;
      shells: ShellQueue;
      retrying: boolean;
      approved: string[];
      blocks: { inRow: number; total: number };
    };
  }
}
