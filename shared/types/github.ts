export const GithubState = ["open", "solved", "dropped", "running", "passed", "failed", "stopped"] as const;
export type GithubState = (typeof GithubState)[number];

export type GithubKind = "issue" | "run";

export interface GithubSeen {
  at: number;
  kind: GithubKind;
  of: string;
  state: GithubState;
  title: string;
  url: string;
}
