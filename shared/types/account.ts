export const LoginMethod = ["claudeai", "console", "sso"] as const;
export type LoginMethod = (typeof LoginMethod)[number];

export interface AccountHeld {
  isSignedIn: boolean;
  email?: string;
  /** As its owner reads it, such as Max. */
  plan?: string;
}

export type AccountChange = { kind: "signed-in" } | { kind: "signed-out" } | { kind: "failed"; reason: string };
