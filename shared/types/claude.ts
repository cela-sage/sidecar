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
  isOk: boolean;
  words: string;
}

/** What Sidecar answers a hook of Claude Code's: the words or the object the hook prints, or that nobody has decided yet. */
export interface HookReply {
  output?: string | object;
  isWaiting?: true;
}
