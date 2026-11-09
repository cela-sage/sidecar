import { resolve, sep } from "node:path";
import { createError } from "h3";
import type { GitDiff, GitLanding, GitView } from "../../../shared/types/git.ts";
import { Diffs, type GitDiffOptions } from "./diff.ts";
import { Exec } from "./exec.ts";
import { Landing, type GitLandOptions } from "./landing.ts";
import { Repo } from "./repo.ts";

const view = async (cwd: string): Promise<GitView> => {
  const read = await Repo.read(cwd);
  if (read.kind !== "repo") return read;
  return { ...read.repo, landing: Landing.landingOf(read.repo.root) };
};

const rootOf = async (cwd: string): Promise<string> => {
  const read = await Repo.read(cwd);
  if (read.kind !== "repo") throw createError({ statusCode: 404, statusMessage: "not a git repository" });
  return read.repo.root;
};

const diff = async ({ cwd, ...rest }: Omit<GitDiffOptions, "root"> & { cwd: string }): Promise<GitDiff> => {
  const root = await rootOf(cwd);
  for (const one of [rest.path, rest.from]) {
    if (one && !resolve(root, one).startsWith(root + sep)) {
      throw createError({ statusCode: 400, statusMessage: "that path is outside the repository" });
    }
  }
  return Diffs.of({ root, ...rest });
};

const fetchOrigin = async (cwd: string): Promise<void> => {
  const answer = await Exec.ask({ args: ["-C", await rootOf(cwd), "fetch", "origin"], timeoutMs: 60_000 });
  if (!answer.isOk) throw createError({ statusCode: 502, statusMessage: answer.stderr.trim() || "the fetch failed" });
};

const land = (options: GitLandOptions): Promise<GitLanding> => Landing.land(options);

const closeLanding = async (cwd: string): Promise<void> => Landing.close(await rootOf(cwd));

export const Git = { closeLanding, diff, fetch: fetchOrigin, land, view };
