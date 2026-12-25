import { dirname, relative } from "node:path";
import { uniq } from "es-toolkit";
import { Brought } from "../../git/change/brought.ts";
import { Exec } from "../../git/exec.ts";
import { GitPlace } from "../../git/place.ts";
import { shownFolderOf } from "../../file/tree.ts";
import { keyOf } from "../../conversation/list/paths.ts";
import { WorktreeBook } from "../../worktree/book.ts";
import { Books, type Tracked } from "./book.ts";
import { Contents, type Content } from "./content.ts";
import { ReviewDiff, type PatchHunk } from "./diff.ts";
import { Standings, type Standing } from "./standing.ts";

export interface TrackAt {
  session: string;
  path: string;
}

export interface TrackEdit extends TrackAt {
  /** What the file held as the edit began. */
  was: Content;
}

export interface TrackPatch extends TrackAt {
  hunks: readonly PatchHunk[];
}

const headOf = async (root: string): Promise<string | undefined> => {
  const { isOk, stdout } = await Exec.ask({ args: ["-C", root, "rev-parse", "--verify", "--quiet", "HEAD"] });
  return isOk ? stdout.trim() : undefined;
};

const asSeen = ({
  session,
  standing,
  tracked,
}: {
  session: string;
  standing: Standing;
  tracked?: Tracked;
}): Tracked => ({
  ...Books.sideOf(session, standing.original),
  seen: Books.sideOf(session, standing.now),
  ...(tracked?.root ? { root: tracked.root } : {}),
  ...(standing.mixedWith ? { mixedWith: standing.mixedWith } : {}),
});

// What others changed since goes under the agent's lines, so an undo leaves it there. A file with none of them is on another branch.
const absorb = async ({ session, path }: TrackAt): Promise<void> => {
  const standing = await Standings.of({ session, path });
  if (!standing || Standings.isSettled(standing)) return;
  Books.put({ session, path, tracked: asSeen({ session, standing, tracked: Books.of(session).files[path] }) });
};

const begin = async (session: string): Promise<void> => {
  for (const path of Object.keys(Books.of(session).files)) await absorb({ session, path });
  const { files, turn } = Books.of(session);
  const roots = uniq(Object.values(files).flatMap(({ root }) => root ?? []));
  const heads = await Promise.all(roots.map(async (root) => [root, await headOf(root)] as const));
  Books.change(session, {
    turn: turn + 1,
    heads: Object.fromEntries(heads.flatMap(([root, head]) => (head ? [[root, head]] : []))),
  });
};

const editing = async ({ session, path, was }: TrackEdit): Promise<void> => {
  const tracked = Books.of(session).files[path];
  const standing = tracked && (await Standings.of({ session, path, now: was }));
  const root = tracked?.root ?? (await GitPlace.at(dirname(path)))?.root;
  const kept = asSeen({ session, standing: standing ?? { original: was, now: was, isClean: true } });
  Books.put({ session, path, tracked: { ...kept, ...(root ? { root } : {}) } });
  const key = keyOf(session);
  if (root)
    void WorktreeBook.note({ key, root }).catch((error: unknown) =>
      console.error(`[worktree] could not note ${root}`, error),
    );
  const { heads } = Books.of(session);
  const head = root && !heads[root] ? await headOf(root) : undefined;
  const folder = shownFolderOf(key);
  Books.change(session, {
    last: { path, ...(folder ? { folder } : {}) },
    ...(root && head ? { heads: { ...heads, [root]: head } } : {}),
  });
};

const baseline = async ({ session, path }: TrackAt): Promise<void> => {
  const was = Contents.at(path);
  if (was) await editing({ session, path, was });
};

const touched = async ({ session, path }: TrackAt): Promise<void> => {
  const tracked = Books.of(session).files[path];
  if (!tracked) return;
  const now = Contents.at(path);
  const before = Books.contentOf(session, tracked);
  const isLeft = !now || !before || Contents.isSame(before, now);
  Books.put({ session, path, ...(isLeft ? {} : { tracked: { ...tracked, seen: Books.sideOf(session, now) } }) });
};

// A Bash command reports its hunks after it ran, so what it started from is rebuilt from them.
const startedFrom = (now: Content, hunks: readonly PatchHunk[]): Content | undefined => {
  if (hunks.every(({ lines }) => lines.every((line) => line.startsWith("+") || line.startsWith("\\"))))
    return Contents.GONE;
  const text = ReviewDiff.unapply(ReviewDiff.textOf(Contents.textOf(now)), hunks);
  return text && { text: ReviewDiff.sourceOf(text) };
};

const patched = async ({ session, path, hunks }: TrackPatch): Promise<void> => {
  const now = Contents.at(path);
  const was = now && startedFrom(now, hunks);
  if (!was) return;
  await editing({ session, path, was });
  await touched({ session, path });
};

interface Moved {
  isMoved: boolean;
  brought: Set<string>;
}

const movedIn = async (session: string, root: string): Promise<Moved> => {
  const from = Books.of(session).heads[root];
  const to = await headOf(root);
  if (!from || !to || from === to) return { isMoved: false, brought: new Set() };
  return { isMoved: true, brought: await Brought.between({ root, from, to }).catch(() => new Set<string>()) };
};

// What a command changed as the turn ran is the agent's own, unless a pull or another conversation brought it.
const recheck = async (session: string): Promise<void> => {
  const moves = new Map<string, Moved>();
  for (const [path, { root, seen }] of Object.entries(Books.of(session).files)) {
    const now = Contents.at(path);
    const before = seen && Books.contentOf(session, seen);
    if (!now || !before || Contents.isSame(before, now) || Standings.othersAt({ session, path, now }).length) continue;
    if (root && !moves.has(root)) moves.set(root, await movedIn(session, root));
    const { isMoved, brought } = (root && moves.get(root)) || { isMoved: false, brought: new Set<string>() };
    if (root && brought.has(relative(root, path))) continue;
    const standing = await Standings.of({ session, path });
    const isRemoved = Contents.isGone(now) && !isMoved && !(root && !(await headOf(root)));
    if (isRemoved || (standing && !Standings.isSettled(standing))) await touched({ session, path });
  }
};

/** A save the user made from Sidecar stays theirs, unless it changed the agent's own lines, which makes it part of them. */
const adopt = ({ session, path }: TrackAt): Promise<void> =>
  Books.inTurn(session, async () => {
    const standing = await Standings.of({ session, path });
    if (standing && !standing.isClean) await touched({ session, path });
  });

export const Track = { adopt, baseline, begin, patched, recheck, touched };
