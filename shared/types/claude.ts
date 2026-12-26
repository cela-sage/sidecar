import type { LoginMethod } from "./account.ts";
import type { Download } from "./download.ts";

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
  /** Why the last update did not go in, until one does. */
  failure?: string;
  isNew: boolean;
  /** Whether Sidecar puts the newer one in by itself. */
  isAutomatic: boolean;
  /** How many agents still run an older one than is installed. */
  behind?: number;
  /** The version the user said they may restart on. */
  agreed?: string;
  /** How many agents are restarting on it now, one after another. */
  restarting?: number;
  /** The conversations whose restart on it did not work. */
  failed?: string[];
}

/** Whether Claude Code can work on this Mac, and what stands in its way. */
export type ClaudeSetup =
  | { kind: "ready" }
  | { kind: "missing" }
  | { kind: "installing"; download?: Download }
  | { kind: "failed"; reason: string }
  | { kind: "signed-out"; reason?: string }
  | { kind: "signing-in"; method: LoginMethod };

export interface ClaudeUpdated {
  /** Whether the user pressed Update for it. */
  isAsked: boolean;
  isOk: boolean;
  words: string;
}

/** What Sidecar answers a hook of Claude Code's: the words or the object the hook prints, or that nobody has decided yet. */
export interface HookReply {
  output?: string | object;
  isWaiting?: true;
}
