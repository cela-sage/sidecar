import { Github } from "../../../lib/github.ts";
import { Git } from "../../../lib/git.ts";
import { Pace } from "../../../lib/pace.ts";
import type { CodePull } from "../../../shared/types/code.ts";
import { Pulls } from "../../../shared/utils/pull/index.ts";

const FRESH_MS = 30_000;

const opened = Pace.kept<Promise<CodePull[]>>(FRESH_MS);

const repoOf = async (root: string): Promise<string | undefined> =>
  Pulls.repoOf((await Git.ask(root, "remote", "get-url", "origin")) ?? "");

const of = async (root: string): Promise<CodePull[]> => {
  const repo = await repoOf(root);
  return repo ? opened.of(repo, () => Github.opened(repo)) : [];
};

export const CodePulls = { drop: opened.drop, of, repoOf };
