export interface RunningTurn {
  turnId?: string;
}

export interface AgentTurn {
  id: string;
  state: "working" | "idle" | "offline";
}

/** What the user pressed on a card during a turn, kept until that turn ends. */
export interface HeldAnswer {
  text: string;
  isTold: boolean;
}

declare module "claude-code" {
  interface PluginState {
    sidecar: {
      relayed: string[];
      lastRelay: { text: string; at: number };
      queued: string[];
      answers: HeldAnswer[];
      notes: string[];
      running: RunningTurn;
      retrying: boolean;
      approved: string[];
    };
  }
}
