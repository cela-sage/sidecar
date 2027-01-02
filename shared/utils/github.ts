import type { GithubKind } from "../types/github.ts";

export interface GithubRef {
  kind: GithubKind;
  number: number;
  repo: string;
}

const ADDRESS = /^https:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/(issues|actions\/runs)\/(\d+)(?:[/?#]\S*)?$/;

const PATHS: Record<GithubKind, string> = { issue: "issues", run: "actions/runs" };

const refOf = (of: string): GithubRef | undefined => {
  const [, repo, path, number] = ADDRESS.exec(of.trim()) ?? [];
  return repo && number ? { kind: path === PATHS.issue ? "issue" : "run", number: Number(number), repo } : undefined;
};

const pathOf = ({ kind, number, repo }: GithubRef): string => `${repo}/${PATHS[kind]}/${number}`;

const nameOf = (ref: GithubRef): string => `https://github.com/${pathOf(ref)}`;

export const GithubLink = { nameOf, pathOf, refOf };
