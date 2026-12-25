import { SidecarConfig } from "../../../../lib/config.ts";
import { Agent } from "../../model/agent.ts";
import { Runs } from "../runs.ts";
import { Git } from "../../../../lib/git.ts";

export interface GitDraft {
  subject: string;
  body: string;
}

const DIFF_CHARS = 40_000;

const SYSTEM = (user: string): string =>
  `You write one git commit message for a change ${user} is about to commit. You get the repo's last commit subjects, which set its shape, and the staged diff. Answer with the message and nothing else, no preamble and no code fence: the subject on the first line in the repo's shape, then a blank line and a body of at most three sentences saying why, or only the subject when the diff speaks for itself. Describe only what the diff shows.`;

export interface DraftOfOptions {
  root: string;
  signal: AbortSignal;
  why?: string;
}

const of = async ({ root, signal, why }: DraftOfOptions): Promise<GitDraft> => {
  const [diff, subjects] = await Promise.all([
    Git.read(root, "diff", "--cached"),
    Git.read(root, "log", "--max-count=20", "--format=%s").catch(() => ""),
  ]);
  if (!diff.trim()) throw Runs.refuse("Nothing is staged, so there is nothing to draft from.");
  const reply = await Agent.haiku({
    prompt: `${why ? `What was asked for this change:\n${why}\n\n` : ""}The repo's last subjects:\n${subjects}\nThe staged diff:\n${diff.slice(0, DIFF_CHARS)}`,
    signal,
    system: SYSTEM(SidecarConfig.user()),
  });
  const [subject = "", ...rest] = reply.trim().split("\n");
  return { body: rest.join("\n").trim(), subject: subject.trim() };
};

export const Drafts = { of };
