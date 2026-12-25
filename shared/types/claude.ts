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

export interface ClaudeUpdated {
  isOk: boolean;
  words: string;
}

/** Whether agents get what the user set up for Claude Code everywhere. */
export interface GlobalConfigState {
  isOn: boolean;
}
