import type { LoginMethod } from "../types/account.ts";

export const SIGN_INS: { method: LoginMethod; say: string }[] = [
  { method: "claudeai", say: "Use my Claude plan" },
  { method: "console", say: "Use an API key" },
];
