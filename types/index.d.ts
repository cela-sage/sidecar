export type RunningTurn = { turnId?: string };

export type AgentTurn = { id: string; state: "working" | "idle" | "offline" };

export type ShellLanding = { id: string; input: string; ms: number; output: string; isStopped: boolean };

export type ShellQueue = { waiting: string[]; landing: ShellLanding[] };

declare module "claude-code" {
  interface PluginState {
    sidecar: {
      relayed: string[];
      typed: string[];
      running: RunningTurn;
      shells: ShellQueue;
      retrying: boolean;
      approved: string[];
      blocks: { inRow: number; total: number };
    };
  }
}
