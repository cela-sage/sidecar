import { relative } from "node:path";
import { Stamp } from "../../../../lib/artifact/stamp.ts";
import type { ReviewChange } from "../../../../shared/types/review.ts";
import { filled } from "../../../../shared/utils/filled.ts";
import { Lines } from "../../../../shared/utils/lines.ts";
import { clip, fenced } from "../../../../shared/utils/text.ts";
import { keyOf } from "../../conversation/list/paths.ts";
import { Fixes } from "../../person/fix.ts";
import { Books, type Left } from "./book.ts";
import { Contents, type Content } from "./content.ts";
import { HeadMoves } from "./moved.ts";

export interface HandAt {
  session: string;
  path: string;
}

export interface HandOpened extends HandAt {
  was: Content;
  root?: string;
}

export interface HandRewritten {
  path: string;
  now: Content;
}

interface HandRead extends HandAt {
  left: Left;
}

interface Found {
  isOver: boolean;
  diff?: string;
}

const MOST_FILES = 100;
const MOST_LINES = 40;
const MOST_CHARS = 300;
const UNTOUCHED: Found = { isOver: false };
const OVER: Found = { isOver: true };

const put = (session: string, left: Record<string, Left>): void => {
  const newest = Object.entries(left).toSorted(([, one], [, two]) => two.at - one.at);
  Books.change(session, { left: Object.fromEntries(newest.slice(0, MOST_FILES)) });
};

// Running a notebook rewrites it, with nobody's hand on the agent's cells.
const isNotebook = (path: string): boolean => path.endsWith(".ipynb");

const opened = ({ session, path, was, root }: HandOpened): void => {
  const { left } = Books.of(session);
  if (left[path] || isNotebook(path)) return;
  const side = Books.sideOf(session, was);
  put(session, { ...left, [path]: { was: side, now: side, at: Date.now(), ...filled({ root }) } });
};

const wrote = ({ session, path }: HandAt): void => {
  const { left } = Books.of(session);
  const held = left[path];
  const now = Contents.at(path);
  const before = held && Books.contentOf(session, held.now);
  if (!held || !now || (before && Contents.isSame(before, now))) return;
  put(session, { ...left, [path]: { ...held, now: Books.sideOf(session, now), at: Date.now() } });
};

const rewritten = (session: string, files: readonly HandRewritten[]): void => {
  const { left } = Books.of(session);
  const own = files.flatMap(({ path, now }) => {
    const held = left[path];
    return held ? [[path, { ...held, now: Books.sideOf(session, now) }] as const] : [];
  });
  if (own.length) put(session, { ...left, ...Object.fromEntries(own) });
};

/** What changed while the turn ran is nobody's hand, since a command of the agent writes files it never names. */
const settle = (session: string): void =>
  rewritten(
    session,
    Object.entries(Books.of(session).left).flatMap(([path, { now }]) => {
      const disk = Contents.at(path);
      const held = Books.contentOf(session, now);
      return disk && held && !Contents.isSame(disk, held) ? [{ path, now: disk }] : [];
    }),
  );

const bare = (lines: readonly string[]): string => lines.join("").replace(/\s+/g, "");

const diffOf = ({ was, left, now }: Record<"was" | "left" | "now", string[]>): string | undefined => {
  const own = Lines.changes(was, left);
  const isOwn = (line: number): boolean => own.some(({ newStart, newEnd }) => line >= newStart && line < newEnd);
  const removedBy = ({ oldStart, oldEnd }: ReviewChange): string[] => left.slice(oldStart, oldEnd);
  const addedBy = ({ newStart, newEnd }: ReviewChange): string[] => now.slice(newStart, newEnd);
  const isOnOwn = ({ oldStart, oldEnd }: ReviewChange): boolean =>
    oldStart === oldEnd
      ? isOwn(oldStart - 1) || isOwn(oldStart)
      : left.slice(oldStart, oldEnd).some((_, index) => isOwn(oldStart + index));
  const lines = Lines.changes(left, now)
    .filter((change) => isOnOwn(change) && bare(removedBy(change)) !== bare(addedBy(change)))
    .flatMap((change) => [
      ...removedBy(change).map((line) => `- ${clip(line, MOST_CHARS)}`),
      ...addedBy(change).map((line) => `+ ${clip(line, MOST_CHARS)}`),
    ]);
  if (!lines.length) return undefined;
  const rest = lines.length - MOST_LINES;
  return [...lines.slice(0, MOST_LINES), ...(rest > 0 ? [`… ${rest} more`] : [])].join("\n");
};

const linesOf = (content: Content): string[] => Lines.split(Stamp.without(Contents.textOf(content)));

const isOfGit = async ({ session, path, left: { root } }: HandRead): Promise<boolean> => {
  if (!root) return false;
  const { brought, isElsewhere } = await HeadMoves.of(session, root);
  return !!isElsewhere || brought.has(relative(root, path));
};

const read = async (at: HandRead): Promise<Found> => {
  const { session, path, left } = at;
  const [was, mine] = [left.was, left.now].map((side) => Books.contentOf(session, side));
  const disk = Contents.at(path);
  if (!was || !mine || !disk || Contents.isGone(mine) || Contents.isGone(disk)) return OVER;
  if (Contents.isSame(mine, disk)) return UNTOUCHED;
  if (Stamp.fields(disk.text).state || Books.isLaterElsewhere({ session, path, at: left.at }) || (await isOfGit(at)))
    return OVER;
  const diff = diffOf({ was: linesOf(was), left: linesOf(mine), now: linesOf(disk) });
  return diff ? { isOver: true, diff } : UNTOUCHED;
};

const taken = async (session: string): Promise<string | undefined> => {
  const held = Object.entries(Books.of(session).left);
  const files = await Promise.all(
    held.map(async ([path, left]) => ({ path, left, ...(await read({ session, path, left })) })),
  );
  if (files.some(({ isOver }) => isOver))
    put(session, Object.fromEntries(files.flatMap(({ path, left, isOver }) => (isOver ? [] : [[path, left]]))));
  const told = files.flatMap(({ path, diff }) => (diff ? [`${path}:\n${fenced(diff, "diff")}`] : []));
  if (!told.length || !Fixes.isKeptBy(keyOf(session))) return undefined;
  return [
    "Since your last turn the user changed what you wrote, most likely by hand, since no agent did. Their version stays:",
    ...told,
    Fixes.KEEP,
  ].join("\n\n");
};

export const ByHand = { opened, rewritten, settle, taken, wrote };
