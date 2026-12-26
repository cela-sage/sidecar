export interface RunningTurn {
  turnId?: string;
}

export interface AgentTurn {
  id: string;
  state: "working" | "idle" | "offline";
}

declare module "claude-code" {
  interface PluginState {
    sidecar: {
      relayed: string[];
      lastRelay: { text: string; at: number };
      queued: string[];
      notes: string[];
      running: RunningTurn;
      retrying: boolean;
      approved: string[];
    };
  }
}
