import z from "zod";
import { GitRows, type GitChange } from "./git/change.ts";
import type { GitLogRow } from "./git/log.ts";
import type { GitMaker } from "./git/person.ts";
import type { GitLanding } from "./git/plan.ts";

export type CodeAgent = Pick<GitMaker, "face" | "key" | "role">;

/** One checkout of the repo. `path` is the project's folder inside it, which is `root` unless the project is a part of the repo. */
export interface CodeTree {
  path: string;
  root: string;
  changes: GitChange[];
  landing?: GitLanding;
}

/** `ahead` and `behind` are against its branch on the remote, `lag` is what main has that it lacks, and `base` the branch it builds on. */
export interface CodeBranch {
  name: string;
  sha: string;
  at: number;
  commits: number;
  files: GitChange[];
  agent?: CodeAgent;
  ahead?: number;
  base?: string;
  behind?: number;
  fork?: string;
  isConflicted?: boolean;
  isMain?: boolean;
  lag?: number;
  maker?: CodeAgent;
  state?: string;
  tree?: CodeTree;
}

export const CodeRefKind = ["local", "remote", "tag"] as const;
export type CodeRefKind = (typeof CodeRefKind)[number];

export interface CodeRef {
  kind: CodeRefKind;
  name: string;
}

export interface CodeView {
  folder: string;
  branches: CodeBranch[];
  refs: CodeRef[];
  hasRemote?: boolean;
  root?: string;
}

export const CodeAsk = ["delete", "merge", "push"] as const;
export type CodeAsk = (typeof CodeAsk)[number];

/** What a push sends, a merge brings or a delete takes. `lost` is only on the remote, and `unsent` only here. */
export interface CodeOutcome {
  commits: CodeLogRow[];
  from: string;
  sha: string;
  to?: string;
  isNew?: boolean;
  isRewritten?: boolean;
  lost?: number;
  pull?: number;
  unsent?: number;
}

/** `of` is the tip of the branch a commit belongs to, and none for one of main's. */
export interface CodeLogRow extends GitLogRow {
  of?: string;
  pull?: number;
}

/** `maker` is an agent's key, and `author` the name of someone who is none. */
export interface CodeLogFilter {
  author?: string;
  maker?: string;
  path?: string;
  text?: string;
}

/** `next` is how many of main's commits to skip for the page after this one, and none where it is the last. */
export interface CodeLogPage {
  rows: CodeLogRow[];
  next?: number;
}

export interface CodeFile extends GitChange {
  added?: number;
  removed?: number;
}

/** A file to commit. `part` leaves lines of it out, and `hash` is the file they were picked in. */
export const CodeCommitFile = z.object({
  part: z.object({ hash: z.string().min(1), without: GitRows }).optional(),
  path: z.string().min(1),
});
export type CodeCommitFile = z.infer<typeof CodeCommitFile>;

/** With no `rev` and `to` it is what is not committed in a checkout. */
export interface CodeChange {
  files: CodeFile[];
  body?: string;
  rev?: string;
  to?: string;
}

/** A line as the commit that wrote it had it. */
export interface CodeLineAt {
  line: number;
  path: string;
}

export interface CodeCommitted extends CodeLineAt {
  sha: string;
}

/** The lines from `from` down to the next run's. With no `was` they are not committed. */
export interface CodeBlameRun {
  from: number;
  was?: CodeCommitted;
}

export interface CodeBlame {
  commits: GitLogRow[];
  runs: CodeBlameRun[];
}

export interface CodePull {
  branch: string;
  into: string;
  isDraft: boolean;
  number: number;
  title: string;
  url: string;
}

export const CodeEditTry = z.object({ rows: z.array(z.string()), words: z.string().min(1) });
export type CodeEditTry = z.infer<typeof CodeEditTry>;

/** Lines `from` to `to` of `text`, the file as the editor holds it, and what to change in them. `tried` is what came back before. */
export const CodeEditAsk = z.object({
  from: z.number().int().positive(),
  path: z.string().min(1),
  text: z.string(),
  to: z.number().int().positive(),
  tree: z.string().min(1),
  tried: z.array(CodeEditTry),
  words: z.string().trim().min(1),
});
export type CodeEditAsk = z.infer<typeof CodeEditAsk>;

/** A `row` is one of the lines that take the place of the picked ones, and `said` is for the user to read. */
export const CodeEditLine = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("row"), text: z.string() }),
  z.object({ kind: z.literal("said"), text: z.string() }),
  z.object({ kind: z.literal("done"), isChanged: z.boolean() }),
  z.object({ kind: z.literal("failed"), failure: z.string() }),
]);
export type CodeEditLine = z.infer<typeof CodeEditLine>;

/** A file in a checkout as the editor holds it, with `path` from its repo. */
export const CodeSenseAsk = z.object({ path: z.string().min(1), text: z.string(), tree: z.string().min(1) });
export type CodeSenseAsk = z.infer<typeof CodeSenseAsk>;

export const CodeSenseAt = CodeSenseAsk.extend({
  column: z.number().int().positive(),
  line: z.number().int().positive(),
});
export type CodeSenseAt = z.infer<typeof CodeSenseAt>;

/** What a name is, as code in a language, with what is written about it. */
export interface CodeName {
  code: string;
  language: string;
  words?: string;
}

export interface CodeSpot {
  column: number;
  line: number;
  path: string;
}

/** `text` is the whole line, and the name stands in it from `start` on. */
export interface CodeUse extends CodeSpot {
  start: number;
  text: string;
}

/** From a name to where it is written, and from there to where it is used. */
export type CodeWay = { kind: "source"; at: CodeSpot } | { kind: "uses"; name: string; uses: CodeUse[] };

export interface CodeMistake {
  column: number;
  line: number;
  toColumn: number;
  toLine: number;
  words: string;
}

/** The lines of a file that are asked about, the first and the last of each run. With no `rows` it is every line. */
export const CodeSaidAsk = CodeSenseAsk.extend({
  rows: z.array(z.tuple([z.number().int().positive(), z.number().int().positive()])).optional(),
});
export type CodeSaidAsk = z.infer<typeof CodeSaidAsk>;

/** What an agent wrote about lines it attached to a message. `turn` is that message in its chat. */
export interface CodeSaid {
  agent: CodeAgent;
  at: string;
  from: number;
  text: string;
  to: number;
  turn?: string;
}

/** What changed a line, and the last place it had. With no `commit` it is work in `tree` that nobody committed yet. */
export interface CodeChanged {
  at: CodeLineAt;
  folder: string;
  tree: string;
  branch?: string;
  commit?: CodeLogRow;
}

/** Where the lines an agent showed are now. */
export type CodeQuoted =
  | { kind: "here"; from: number; path: string }
  | { kind: "changed"; path: string; by?: CodeChanged }
  | { kind: "unknown"; path: string };
