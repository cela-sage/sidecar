import { statSync } from "node:fs";
import { relative } from "node:path";
import type { ReviewFile, ReviewPast, ReviewRow, ReviewSnapshot } from "../../../shared/types/review.ts";
import { Lines } from "../../../shared/utils/lines.ts";
import { hashOf } from "../file/touched.ts";
import { Contents, ReviewKeep } from "./keep/index.ts";
import { placeOf } from "./place.ts";

export interface ReviewAt {
  key: string;
  path: string;
}

type Book = ReturnType<typeof ReviewKeep.book>;
type Tracked = Book["files"][string];

interface RowRead {
  session: string;
  path: string;
  root?: string;
}

const rows = new WeakMap<Tracked, { stamp: string; row?: ReviewRow }>();

const stampOf = (path: string): string => {
  const stat = statSync(path, { throwIfNoEntry: false });
  return stat ? `${stat.mtimeMs}:${stat.size}` : "";
};

const isOwn = (path: string, root?: string): boolean =>
  (root ? relative(root, path) : path).split("/").includes(".claude");

/** Both sides of a file with lines left to review. */
const fileOf = async ({ key, path }: ReviewAt): Promise<ReviewFile | undefined> => {
  const session = ReviewKeep.sessionOf(key);
  const standing = session && (await ReviewKeep.standing({ session, path }));
  if (!session || !standing || ReviewKeep.isSettled(standing)) return undefined;
  const { original: before, now } = standing;
  const original = Lines.split(Contents.textOf(before));
  const current = Lines.split(Contents.textOf(now));
  const blob = ReviewKeep.keptAt(session, before)?.blob;
  return {
    path,
    original,
    current,
    changes: Lines.changes(original, current),
    ...(blob ? { blob } : { isNew: true }),
    ...(Contents.isGone(now) ? { isDeleted: true } : { hash: hashOf(now.text) }),
  };
};

const read = async ({ session, path, root }: RowRead): Promise<ReviewRow | undefined> => {
  const standing = await ReviewKeep.standing({ session, path });
  if (!standing || ReviewKeep.isSettled(standing)) return undefined;
  const { original, now, mixedWith } = standing;
  const changes = Lines.changes(Lines.split(Contents.textOf(original)), Lines.split(Contents.textOf(now)));
  return {
    path,
    ...Lines.counts(changes),
    version: [original, now].map((side) => (Contents.isGone(side) ? "" : hashOf(side.text))).join(":"),
    ...(Contents.isGone(original) ? { isNew: true } : {}),
    ...(Contents.isGone(now) ? { isDeleted: true } : {}),
    ...(isOwn(path, root) ? { isOwn: true } : {}),
    ...(mixedWith ? { mixedWith } : {}),
  };
};

// Kept while neither the file nor what the book holds for it moved, since a snapshot is read every few seconds.
const rowOf = async (session: string, [path, tracked]: [string, Tracked]): Promise<ReviewRow | undefined> => {
  const stamp = stampOf(path);
  const held = rows.get(tracked);
  if (held?.stamp === stamp) return held.row;
  const row = await read({ session, path, root: tracked.root });
  rows.set(tracked, { stamp, ...(row ? { row } : {}) });
  return row;
};

const pastOf = (steps: Book["back"]): ReviewPast | undefined => {
  const step = steps.at(-1);
  return step && { kind: step.kind, what: step.what };
};

const of = async (key: string): Promise<ReviewSnapshot> => {
  const session = ReviewKeep.sessionOf(key);
  const place = await placeOf(key);
  if (!session) return { key, files: [], undone: [], ...(place ? { place } : {}) };
  const book = ReviewKeep.book(session);
  const found = await Promise.all(Object.entries(book.files).map((entry) => rowOf(session, entry)));
  const [back, forward] = [pastOf(book.back), pastOf(book.forward)];
  return {
    key,
    files: found.filter((row) => !!row).toSorted((a, b) => a.path.localeCompare(b.path)),
    undone: ReviewKeep.undone(session),
    ...(book.last ? { last: book.last.path } : {}),
    ...(place ? { place } : {}),
    ...(back ? { back } : {}),
    ...(forward ? { forward } : {}),
  };
};

/** Where the file before the agent is kept, and none where there was no such file. */
const originalOf = async ({ key, path }: ReviewAt): Promise<string | undefined> => {
  const session = ReviewKeep.sessionOf(key);
  const standing = session && (await ReviewKeep.standing({ session, path }));
  return session && standing ? ReviewKeep.keptAt(session, standing.original)?.file : undefined;
};

const isTracked = ({ key, path }: ReviewAt): boolean => {
  const session = ReviewKeep.sessionOf(key);
  return !!session && !!ReviewKeep.book(session).files[path];
};

export const ReviewShown = { fileOf, isTracked, of, originalOf };
