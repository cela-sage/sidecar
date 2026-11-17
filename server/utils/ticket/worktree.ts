import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname } from "node:path";
import z from "zod";
import { Documents } from "../../db/documents.ts";
import * as Events from "../../db/events.ts";
import { Refusal } from "../../../lib/sidecar/refusal.ts";
import type { Topic } from "../../../shared/types/events.ts";
import type { GitLanding } from "../../../shared/types/git.ts";
import { gitCrewOf } from "../git/route.ts";
import { Worktrees } from "../git/worktrees.ts";
import { liveSessions } from "../sessions/index.ts";
import { Moves } from "../sessions/moves.ts";
import type { Caller } from "../tasks/caller.ts";

export interface WorktreeLanding {
  slug: string;
  caller: Caller;
}

export interface WorktreeFolder {
  slug: string;
  key: string;
  cwd: string;
}

const KIND = "ticket-worktree";
const RETRY_MS = 10 * 60_000;
const TOPICS: Topic[] = ["task.changed", "conversation.changed"];

const Held = z.object({
  path: z.string(),
  base: z.string(),
  branch: z.string().optional(),
  key: z.string(),
  removed: z.literal(true).optional(),
});
type Held = z.infer<typeof Held>;
type Tree = Pick<Held, "path" | "base" | "branch">;

const tried = new Map<string, number>();
let offset: number | undefined;
let isSweeping = false;

const git = (dir: string, ...args: string[]): string | undefined => {
  const ran = spawnSync("git", ["-C", dir, ...args], { encoding: "utf8" });
  return ran.status === 0 ? ran.stdout.trim() : undefined;
};

// A linked worktree keeps its own git dir apart from the repo's common one, which is how the base checkout tells itself apart.
const treeOf = (cwd: string): Tree | undefined => {
  const read = git(cwd, "rev-parse", "--path-format=absolute", "--show-toplevel", "--git-dir", "--git-common-dir");
  const [path, own, common] = read?.split("\n") ?? [];
  if (!path || !own || !common || own === common) return undefined;
  const branch = git(path, "symbolic-ref", "--quiet", "--short", "HEAD");
  return { path, base: dirname(common), ...(branch ? { branch } : {}) };
};

const pushOf = ({ path, branch }: Tree): string => {
  if (!branch) return `git -C ${path} switch -c <branch>, then git -C ${path} push -u origin <branch>`;
  return git(path, "rev-parse", "--abbrev-ref", "@{upstream}")
    ? `git -C ${path} push`
    : `git -C ${path} push -u origin ${branch}`;
};

const unpushedIn = (path: string): number =>
  git(path, "remote") ? Number(git(path, "rev-list", "--count", "HEAD", "--not", "--remotes") ?? 0) : 0;

const demandIn = ({ slug, key, cwd }: WorktreeFolder): void => {
  const tree = treeOf(cwd);
  if (!tree) return void Documents.drop(KIND, slug);
  if (git(tree.path, "status", "--porcelain"))
    throw new Refusal(
      `${slug} goes to review from a clean worktree, and ${tree.path} has uncommitted changes. Commit them, check that git -C ${tree.path} status --porcelain prints nothing, then say done again`,
      2,
    );
  const unpushed = unpushedIn(tree.path);
  if (unpushed)
    throw new Refusal(
      `${slug} goes to review with its work pushed, and ${unpushed} commit${unpushed === 1 ? "" : "s"} of ${tree.path} ${unpushed === 1 ? "is" : "are"} on no remote. Run ${pushOf(tree)}, then say done again`,
      2,
    );
  Documents.put({ kind: KIND, key: slug, value: { ...tree, key } });
};

// The worktree comes from the folder of the conversation that runs done, so a ticket needs no field for it.
const demandLanded = ({ slug, caller: { key } }: WorktreeLanding): void => {
  const cwd = key ? liveSessions({ scope: "live", key }).find((one) => one.key === key)?.cwd : undefined;
  if (key && cwd) demandIn({ slug, key, cwd });
};

const reopenOf = (slug: string): string | undefined => {
  const held = Documents.get({ kind: KIND, key: slug, schema: Held });
  if (!held?.branch) return undefined;
  if (!held.removed) return `It was built in the worktree ${held.path} on ${held.branch}.`;
  return `Its worktree was removed when it went to review, and its branch ${held.branch} stays, so build again in a new one: git -C ${held.base} worktree add ${held.path} ${held.branch}.`;
};

// A removal runs on after Worktrees.remove returns, so each change it reports wakes the wait for its last phase.
const removed = async (held: Held): Promise<GitLanding> => {
  let wake = (): void => {};
  const landing = await Worktrees.remove({
    root: held.base,
    crew: gitCrewOf(""),
    path: held.path,
    onChange: () => wake(),
  });
  while (landing.phase === "running") await new Promise<void>((resolve) => (wake = resolve));
  return landing;
};

const markRemoved = (slug: string, held: Held): void =>
  Documents.put({ kind: KIND, key: slug, value: { ...held, removed: true } });

const tidy = async (slug: string, held: Held): Promise<void> => {
  if (!existsSync(held.path)) return markRemoved(slug, held);
  const landing = await removed(held);
  if (landing.phase === "done") return markRemoved(slug, held);
  console.error(`[worktree] ${slug} keeps ${held.path}: ${landing.intro ?? landing.title}`);
};

const tidyAll = async (): Promise<void> => {
  const sessions = liveSessions();
  for (const { key: slug, value: held } of Documents.all(KIND, Held)) {
    const key = Moves.latest(held.key);
    if (held.removed || sessions.some((one) => one.key === key && one.presence === "online")) continue;
    if (Date.now() - (tried.get(slug) ?? 0) < RETRY_MS) continue;
    tried.set(slug, Date.now());
    await tidy(slug, held).catch((error: unknown) => console.error(`[worktree] ${slug} keeps ${held.path}`, error));
  }
};

const sweep = async (): Promise<void> => {
  if (isSweeping) return;
  const isFirst = !offset;
  const slice = Events.read((offset ??= Events.end()), TOPICS);
  offset = slice.offset;
  if (!isFirst && !slice.events.length) return;
  isSweeping = true;
  await tidyAll().finally(() => (isSweeping = false));
};

export const TicketWorktrees = { demandIn, demandLanded, reopenOf, sweep };
