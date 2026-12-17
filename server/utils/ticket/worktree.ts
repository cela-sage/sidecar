import { existsSync, readFileSync } from "node:fs";
import { dirname } from "node:path";
import z from "zod";
import { Documents } from "../../db/documents.ts";
import * as Events from "../../db/events.ts";
import { Refusal } from "../../../lib/refusal.ts";
import type { Topic } from "../../../shared/types/events.ts";
import type { GitLanding } from "../../../shared/types/git.ts";
import { Subtasks } from "../../../shared/utils/subtasks.ts";
import { Exec } from "../git/exec.ts";
import { gitCrewOf } from "../git/route.ts";
import { Worktrees } from "../git/worktrees.ts";
import { liveSessions } from "../conversation/list/index.ts";
import { Moves } from "../conversation/list/move.ts";
import { TeamBoards } from "../team/board.ts";
import { transcriptIndex } from "../conversation/list/transcripts.ts";
import type { Caller } from "../workstream/caller.ts";
import { TaskHistory } from "../workstream/history.ts";

export interface WorktreeLanding {
  slug: string;
  team?: string;
  caller: Caller;
}

export interface WorktreeBuilder {
  key: string;
  cwd: string;
}

export interface WorktreeFolders {
  slug: string;
  builders: WorktreeBuilder[];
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
const Kept = z.object({ trees: z.array(Held) });

const tried = new Map<string, number>();
let offset: number | undefined;
let isSweeping = false;

const git = async (dir: string, ...args: string[]): Promise<string | undefined> => {
  const { isOk, stdout } = await Exec.ask({ args: ["-C", dir, ...args] });
  return isOk ? stdout.trim() : undefined;
};

// A linked worktree keeps its own git dir apart from the repo's common one, which is how the base checkout tells itself apart.
const treeOf = async (cwd: string): Promise<Tree | undefined> => {
  const read = await git(
    cwd,
    "rev-parse",
    "--path-format=absolute",
    "--show-toplevel",
    "--git-dir",
    "--git-common-dir",
  );
  const [path, own, common] = read?.split("\n") ?? [];
  if (!path || !own || !common || own === common) return undefined;
  const branch = await git(path, "symbolic-ref", "--quiet", "--short", "HEAD");
  return { path, base: dirname(common), ...(branch ? { branch } : {}) };
};

const pushOf = async ({ path, branch }: Tree): Promise<string> => {
  if (!branch) return `git -C ${path} switch -c <branch>, then git -C ${path} push -u origin <branch>`;
  return (await git(path, "rev-parse", "--abbrev-ref", "@{upstream}"))
    ? `git -C ${path} push`
    : `git -C ${path} push -u origin ${branch}`;
};

const unpushedIn = async (path: string): Promise<number> =>
  (await git(path, "remote")) ? Number((await git(path, "rev-list", "--count", "HEAD", "--not", "--remotes")) ?? 0) : 0;

const demandClean = async (slug: string, tree: Tree): Promise<void> => {
  if (await git(tree.path, "status", "--porcelain"))
    throw new Refusal(
      `${slug} goes to review from clean worktrees, and ${tree.path} has uncommitted changes. Commit them, check that git -C ${tree.path} status --porcelain prints nothing, then say done again`,
      2,
    );
  const unpushed = await unpushedIn(tree.path);
  if (unpushed)
    throw new Refusal(
      `${slug} goes to review with its work pushed, and ${unpushed} commit${unpushed === 1 ? "" : "s"} of ${tree.path} ${unpushed === 1 ? "is" : "are"} on no remote. Run ${await pushOf(tree)}, then say done again`,
      2,
    );
};

const demandIn = async ({ slug, builders }: WorktreeFolders): Promise<void> => {
  const read = await Promise.all(builders.map(async ({ key, cwd }) => ({ key, tree: await treeOf(cwd) })));
  const found = read.flatMap(({ key, tree }) => (tree ? [{ ...tree, key }] : []));
  const trees = found.filter((one, at) => found.findIndex((other) => other.path === one.path) === at);
  if (!trees.length) return void Documents.drop(KIND, slug);
  for (const tree of trees) await demandClean(slug, tree);
  Documents.put({ kind: KIND, key: slug, value: { trees } });
};

const CWD = /"cwd":"([^"]+)"/;
const AT = /"timestamp":"([^"]+)"/;

// A session's registry keeps the folder it started in, and only its transcript follows it into a worktree, line by line.
const foldersOf = (key: string, since: string): string[] => {
  const ref = transcriptIndex().get(key);
  const text = ref && existsSync(ref.path) ? readFileSync(ref.path, "utf8") : "";
  const folders = text.split("\n").flatMap((line) => {
    const cwd = CWD.exec(line)?.[1];
    const at = AT.exec(line)?.[1] ?? "";
    return cwd && at >= since ? [cwd] : [];
  });
  return [...new Set(folders)];
};

const sinceOf = (slug: string): string =>
  TaskHistory.read(slug).findLast((entry) => entry.kind === "state" && entry.move.now === "running")?.at ?? "";

// A lead runs done from its project's folder, so the worktrees are found from everyone who built the ticket: the caller and each owner of its subtasks.
const demandLanded = async ({ slug, team, caller }: WorktreeLanding): Promise<void> => {
  const owners = team ? Subtasks.of(TeamBoards.of(team).tasks, slug).flatMap((one) => one.owner ?? []) : [];
  const keys = [...new Set([...(caller.key ? [caller.key] : []), ...owners])];
  if (!keys.length) return;
  const sessions = liveSessions({ scope: "seated" });
  const since = sinceOf(slug);
  const builders = keys.flatMap((key) => {
    const started = sessions.find((one) => one.key === key)?.cwd;
    const folders = new Set([...(started ? [started] : []), ...foldersOf(key, since)]);
    return [...folders].map((cwd) => ({ key, cwd }));
  });
  await demandIn({ slug, builders });
};

const reopenOf = (slug: string): string | undefined => {
  const trees = Documents.get({ kind: KIND, key: slug, schema: Kept })?.trees.filter((one) => !!one.branch) ?? [];
  if (!trees.length) return undefined;
  return trees
    .map((held) =>
      held.removed
        ? `Its worktree on ${held.branch} was removed when it went to review, and the branch stays, so build again in a new one: git -C ${held.base} worktree add ${held.path} ${held.branch}.`
        : `It was built in the worktree ${held.path} on ${held.branch}.`,
    )
    .join(" ");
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

const tidy = async (slug: string, held: Held): Promise<boolean> => {
  if (!existsSync(held.path)) return true;
  const landing = await removed(held);
  if (landing.phase === "done") return true;
  console.error(`[worktree] ${slug} keeps ${held.path}: ${landing.intro ?? landing.title}`);
  return false;
};

const tidyAll = async (): Promise<void> => {
  const online = new Set(
    liveSessions({ scope: "live" })
      .filter((one) => one.presence === "online")
      .map((one) => one.key),
  );
  const latest = Moves.follow();
  const isOnline = (key: string): boolean => online.has(latest(key));
  for (const { key: slug, value } of Documents.all(KIND, Kept)) {
    const due = value.trees.filter((held) => !held.removed && !isOnline(held.key));
    if (!due.length || Date.now() - (tried.get(slug) ?? 0) < RETRY_MS) continue;
    tried.set(slug, Date.now());
    const gone = new Set<string>();
    for (const held of due) {
      const isGone = await tidy(slug, held).catch((error: unknown) => {
        console.error(`[worktree] ${slug} keeps ${held.path}`, error);
        return false;
      });
      if (isGone) gone.add(held.path);
    }
    if (!gone.size) continue;
    const trees = value.trees.map((held) => (gone.has(held.path) ? { ...held, removed: true as const } : held));
    Documents.put({ kind: KIND, key: slug, value: { trees } });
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
