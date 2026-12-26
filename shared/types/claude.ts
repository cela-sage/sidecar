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
  isUpdating: boolean;
  failure?: string;
  isNew: boolean;
  isAutomatic: boolean;
  behind?: number;
  agreed?: string;
  restarting?: number;
  failed?: string[];
}

export type ClaudeSetup =
  | { kind: "ready" }
  | { kind: "missing" }
  | { kind: "installing"; download?: Download }
  | { kind: "failed"; reason: string }
  | { kind: "signed-out"; reason?: string }
  | { kind: "signing-in"; method: LoginMethod };

export interface ClaudeUpdated {
  isAsked: boolean;
  isOk: boolean;
  words: string;
}

export interface HookReply {
  output?: string | object;
  isWaiting?: true;
}
