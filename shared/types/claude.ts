import type { LoginMethod } from "./account.ts";

export interface ClaudeInstall {
  version: string;
  installedAt?: number;
}

export interface ClaudePending {
  from: string;
  to: string;
  at: number;
}

export interface ClaudeState {
  installed?: ClaudeInstall;
  latest?: string;
  checkedAt?: number;
  isUpdating: boolean;
  output: string[];
  isNew: boolean;
}

/** Whether Claude Code can work on this Mac, and what stands in its way. */
export type ClaudeSetup =
  | { kind: "ready" }
  | { kind: "missing" }
  | { kind: "installing" }
  | { kind: "failed"; reason: string }
  | { kind: "signed-out"; reason?: string }
  | { kind: "signing-in"; method: LoginMethod };

export interface ClaudeUpdated {
  isOk: boolean;
  words: string;
}

/** Whether agents get what the user set up for Claude Code everywhere. */
export interface GlobalConfigState {
  isOn: boolean;
}
