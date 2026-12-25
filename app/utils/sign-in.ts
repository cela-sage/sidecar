import type { LoginMethod } from "~~/shared/types/account";

/** The ways to sign in to Claude Code, each said by what pays for it. */
export const SIGN_INS: { method: LoginMethod; say: string }[] = [
  { method: "claudeai", say: "Use my Claude plan" },
  { method: "console", say: "Use an API key" },
];
