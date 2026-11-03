export const LoginMethod = ["claudeai", "console", "sso"] as const;
export type LoginMethod = (typeof LoginMethod)[number];

export type AccountChange = { kind: "signed-in" } | { kind: "signed-out" } | { kind: "failed"; reason: string };
