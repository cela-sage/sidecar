export const LoginMethod = ["claudeai", "console", "sso"] as const;
export type LoginMethod = (typeof LoginMethod)[number];

export interface AccountHeld {
  isSignedIn: boolean;
  email?: string;
  /** As its owner reads it, such as Max. */
  plan?: string;
}

export interface SignInFailed {
  kind: "failed";
  reason: string;
  /** Chief of Staff asks for it again, so nothing else has to say that it failed. */
  isAsked?: boolean;
}

export type AccountChange = { kind: "signed-in" } | { kind: "signed-out" } | SignInFailed;
