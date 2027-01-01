export const LoginMethod = ["claudeai", "console", "sso"] as const;
export type LoginMethod = (typeof LoginMethod)[number];

export interface AccountHeld {
  isSignedIn: boolean;
  id?: string;
  email?: string;
  plan?: string;
}

export interface SignInFailed {
  kind: "failed";
  reason: string;
  isAsked?: boolean;
}

export type AccountChange = { kind: "signed-in" } | { kind: "signed-out" } | SignInFailed;
