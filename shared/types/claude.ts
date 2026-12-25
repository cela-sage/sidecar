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
  /** Whether Sidecar puts the newer one in by itself. */
  isAutomatic: boolean;
  /** How many agents still run an older one than is installed. */
  behind?: number;
  /** The version the user said they may restart on. */
  agreed?: string;
  /** How many agents are restarting on it now, one after another. */
  restarting?: number;
}

/** The Claude Code on its way, as far as the installer has it. */
export interface ClaudeDownload {
  /** The host it comes from. */
  from: string;
  /** In bytes, as the total, which is missing where the release does not say how big it is. */
  loaded: number;
  total?: number;
  /** At the speed so far. */
  leftMs?: number;
  version: string;
}

/** Whether Claude Code can work on this Mac, and what stands in its way. */
export type ClaudeSetup =
  | { kind: "ready" }
  | { kind: "missing" }
  | { kind: "installing"; download?: ClaudeDownload }
  | { kind: "failed"; reason: string }
  | { kind: "signed-out"; reason?: string }
  | { kind: "signing-in"; method: LoginMethod };

export interface ClaudeUpdated {
  /** Whether the user pressed Update for it. */
  isAsked: boolean;
  isOk: boolean;
  words: string;
}
