import { existsSync, readFileSync } from "node:fs";
import { uniq, uniqBy } from "es-toolkit";
import z from "zod";
import { Pace } from "../../../lib/pace.ts";
import { Documents } from "../../db/documents.ts";
import { Refusal } from "../../../lib/refusal.ts";
import type { LiveSession } from "../../../shared/types/conversation/status.ts";
import { Seated } from "../../../shared/utils/seated.ts";
import { does, plural } from "../../../shared/utils/text.ts";
import { Workstreams } from "../../../shared/utils/workstream/name.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { EventSweep } from "../event/index.ts";
import { GitPlace } from "../git/place.ts";
import { liveSessions, onlineKeys } from "../conversation/list/index.ts";
import { Moves } from "../conversation/list/move.ts";
import { transcriptOf } from "../conversation/list/transcripts.ts";
import type { Caller } from "../workstream/caller.ts";
import { TaskFiles } from "../workstream/file.ts";
import { TaskHistory } from "../workstream/history.ts";
import { WorktreeAsk } from "../worktree/ask.ts";
import { WorktreeBook } from "../worktree/book.ts";
import { removeWorktree } from "../worktree/removal.ts";
import { Git } from "../../../lib/git.ts";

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

const tries = Pace.tries(RETRY_MS);

const treeOf = async (cwd: string): Promise<Tree | undefined> => {
  const place = await GitPlace.at(cwd);
  if (!place?.isWorktree) return undefined;
  const { root, base, branch } = place;
  return { path: root, base, ...filled({ branch }) };
};

const pushOf = async ({ path, branch }: Tree): Promise<string> => {
  if (!branch) return `git -C ${path} switch -c <branch>, then git -C ${path} push -u origin <branch>`;
  return (await Git.ask(path, "rev-parse", "--abbrev-ref", "@{upstream}"))
    ? `git -C ${path} push`
    : `git -C ${path} push -u origin ${branch}`;
};

const unpushedIn = async (path: string): Promise<number> =>
  (await Git.ask(path, "remote")) ? Git.count(path, "HEAD", "--not", "--remotes").catch(() => 0) : 0;

const demandClean = async (slug: string, tree: Tree): Promise<void> => {
  if (await Git.ask(tree.path, "status", "--porcelain"))
    throw new Refusal(
      `${slug} goes to review from clean worktrees, and ${tree.path} has uncommitted changes. Commit them, check that git -C ${tree.path} status --porcelain prints nothing, then say done again`,
      2,
    );
  const unpushed = await unpushedIn(tree.path);
  if (unpushed)
    throw new Refusal(
      `${slug} goes to review with its work pushed, and ${plural(unpushed, "commit")} of ${tree.path} ${does(unpushed, "is")} on no remote. Run ${await pushOf(tree)}, then say done again`,
      2,
    );
};

const demandIn = async ({ slug, builders }: WorktreeFolders): Promise<void> => {
  const read = await Promise.all(builders.map(async ({ key, cwd }) => ({ key, tree: await treeOf(cwd) })));
  const found = read.flatMap(({ key, tree }) => (tree ? [{ ...tree, key }] : []));
  const trees = uniqBy(found, ({ path }) => path);
  if (!trees.length) return void Documents.drop(KIND, slug);
  for (const tree of trees) await demandClean(slug, tree);
  Documents.put({ kind: KIND, key: slug, value: { trees } });
};

const CWD = /"cwd":"([^"]+)"/;
const AT = /"timestamp":"([^"]+)"/;

// A session's registry keeps the folder it started in, and only its transcript follows it into a worktree, line by line.
const foldersOf = (key: string, since: string): string[] => {
  const ref = transcriptOf(key);
  const text = ref && existsSync(ref.path) ? readFileSync(ref.path, "utf8") : "";
  const folders = text.split("\n").flatMap((line) => {
    const cwd = CWD.exec(line)?.[1];
    const at = AT.exec(line)?.[1] ?? "";
    return cwd && at >= since ? [cwd] : [];
  });
  return uniq(folders);
};

const sinceOf = (slug: string): string =>
  TaskHistory.read(slug).findLast((entry) => entry.kind === "state" && entry.move.now === "running")?.at ?? "";

// A lead runs done from its project's folder, so the worktrees are those of whoever on its team was at work since the ticket started.
const demandLanded = async ({ slug, team, caller }: WorktreeLanding): Promise<void> => {
  const sessions = liveSessions({ scope: "seated" });
  const since = sinceOf(slug);
  const wasAtWork = ({ lastActive = 0 }: LiveSession): boolean => new Date(lastActive).toISOString() >= since;
  const crew = team ? sessions.filter((one) => Seated.worksOn(one.seat, team) && wasAtWork(one)) : [];
  const keys = uniq([...(caller.key ? [caller.key] : []), ...crew.map(({ key }) => key)]);
  if (!keys.length) return;
  const builders = keys.flatMap((key) => {
    const started = sessions.find((one) => one.key === key)?.cwd;
    const folders = [...(started ? [started] : []), ...foldersOf(key, since), ...WorktreeBook.heldBy(key, since)];
    return uniq(folders).map((cwd) => ({ key, cwd }));
  });
  await demandIn({ slug, builders });
};

const treesOf = (slug: string): Held[] => Documents.get({ kind: KIND, key: slug, schema: Kept })?.trees ?? [];

/** The repository a ticket was built in, where its work is read and run. */
const baseOf = (slug: string): string | undefined => treesOf(slug)[0]?.base;

const reopenOf = (slug: string): string | undefined => {
  const trees = treesOf(slug).filter((one) => !!one.branch);
  if (!trees.length) return undefined;
  return trees
    .map((held) =>
      held.removed
        ? `Its worktree on ${held.branch} was removed when it went to review, and the branch stays, so build again in a new one: git -C ${held.base} worktree add ${held.path} ${held.branch}.`
        : `It was built in the worktree ${held.path} on ${held.branch}.`,
    )
    .join(" ");
};

// A ticket sent back is built again in the same worktree, so what lies there is asked about once the ticket is finished.
const askAbout = async (slug: string, { base, branch, path }: Held): Promise<void> => {
  const file = TaskFiles.all().find((one) => one.slug === slug);
  if (!file || !Workstreams.closes(file.task.state)) return;
  const { id = slug, project } = file.task;
  const over = `The ticket ${id}, "${file.title}", is finished`;
  await WorktreeAsk.about({ path, base, over, ...filled({ branch, project }) });
};

const tidy = async (slug: string, held: Held): Promise<boolean> => {
  if (!existsSync(held.path)) return true;
  if (!(await Git.isClean(held.path))) {
    await askAbout(slug, held);
    return false;
  }
  const landing = await removeWorktree(held);
  if (landing.phase === "done") return true;
  console.error(`[worktree] ${slug} keeps ${held.path}: ${landing.intro ?? landing.title}`);
  return false;
};

const tidyAll = async (): Promise<void> => {
  const online = onlineKeys();
  const latest = Moves.follow();
  const isOnline = (key: string): boolean => online.has(latest(key));
  for (const { key: slug, value } of Documents.all(KIND, Kept)) {
    const due = value.trees.filter((held) => !held.removed && !isOnline(held.key));
    if (!due.length || !tries.take(slug)) continue;
    const gone = new Set<string>();
    for (const held of due) {
      const isGone = await tidy(slug, held).catch((error: unknown) => {
        console.error(`[worktree] ${slug} keeps ${held.path}`, error);
        return false;
      });
      if (!isGone) continue;
      gone.add(held.path);
      await WorktreeAsk.gone(held.path);
    }
    if (!gone.size) continue;
    const trees = value.trees.map((held) => (gone.has(held.path) ? { ...held, removed: true as const } : held));
    Documents.put({ kind: KIND, key: slug, value: { trees } });
  }
};

const sweep = EventSweep.of({
  topics: ["task.changed", "conversation.changed"],
  run: tidyAll,
  failure: "[worktree] could not sweep the worktrees of tickets in review",
});

export const TicketWorktrees = { baseOf, demandLanded, reopenOf, sweep };
