import { basename } from "node:path";
import type { ReviewAction, ReviewReply } from "../../../../shared/types/review.ts";
import { filesNamed } from "../../../../shared/utils/file.ts";
import { Recommit, type HeadChange, type TextChange } from "../../git/change/recommit.ts";
import { hashOf } from "../../file/touched.ts";
import { Books, type Side, type Tracked } from "./book.ts";
import { Contents, type Content } from "./content.ts";
import { ReviewDiff } from "./diff.ts";
import { Past } from "./past.ts";
import { Refused } from "./refused.ts";
import { Standings, type Standing } from "./standing.ts";

type ActionOf<Kind extends ReviewAction["do"]> = Extract<ReviewAction, { do: Kind }>;

const spanOf = (lines: readonly number[]): string => {
  const sorted = [...lines].sort((a, b) => a - b);
  return sorted.length === 1 ? `line ${sorted[0]}` : `lines ${sorted[0]}-${sorted.at(-1)}`;
};

const openOf = async (session: string, paths: readonly string[]): Promise<(Standing & { path: string })[]> => {
  const read = await Promise.all(
    paths.map(async (path) => {
      const standing = await Standings.of({ session, path });
      return standing && !Standings.isSettled(standing) ? { path, ...standing } : undefined;
    }),
  );
  return read.filter((one) => !!one);
};

// History gains a commit only once the user said so.
const dueOf = async (rewrites: readonly TextChange[], canCommit: boolean): Promise<HeadChange[]> => {
  const due = await Recommit.due(rewrites);
  if (due.length && !canCommit) throw new Refused("committed", { paths: due.map(({ path }) => path) });
  return due;
};

const keep = async (session: string, { paths }: ActionOf<"keep">): Promise<void> => {
  const kept = (await openOf(session, paths)).map(({ path }) => path);
  if (!kept.length) throw new Refused("nothing-left");
  await Past.settle({ session, kind: "keep", what: filesNamed(kept), paths: kept, after: {}, rewrites: [], due: [] });
};

const undo = async (session: string, { paths, canCommit, canMix }: ActionOf<"undo">): Promise<string[]> => {
  const open = await openOf(session, paths);
  if (!open.length) throw new Refused("nothing-left");
  const isLeft = ({ mixedWith }: Standing): boolean => !canMix && !!mixedWith;
  const left = open.filter(isLeft).map(({ path }) => path);
  const own = open.filter((one) => !isLeft(one));
  if (!own.length) return left;
  const undone = own.map(({ path }) => path);
  const rewrites = own.map(({ path, original, now }) => ({ path, was: now, now: original }));
  const due = await dueOf(rewrites, canCommit);
  await Past.settle({ session, kind: "undo", what: filesNamed(undone), paths: undone, after: {}, rewrites, due });
  return left;
};

const zeroBased = (numbers: readonly number[]): number[] => numbers.map((line) => line - 1);

const isShown = (
  standing: Standing,
  { blob, original, hash }: { blob?: string; original: Side; hash?: string },
): boolean => {
  const { now } = standing;
  return original.blob === blob && (Contents.isGone(now) ? undefined : hashOf(now.text)) === hash;
};

const trackedAs = (
  session: string,
  { was, seen, before }: { was: Tracked; seen: Content; before: Content },
): Tracked => {
  const { blob: _, ...rest } = was;
  return { ...Books.sideOf(session, before), ...rest, seen: Books.sideOf(session, seen) };
};

// Keeping moves the original forward and undoing writes the file, which is gone with its last line where one side never had it.
const lines = async (session: string, action: ActionOf<"keep-lines" | "undo-lines">): Promise<void> => {
  const { path, blob, hash, canCommit } = action;
  const [standing] = await openOf(session, [path]);
  const was = Books.of(session).files[path];
  if (!standing || !was) throw new Refused("nothing-left", { paths: [path] });
  const { original, now } = standing;
  if (!isShown(standing, { blob, hash, original: Books.sideOf(session, original) }))
    throw new Refused("changed-since", { paths: [path] });
  const isKept = action.do === "keep-lines";
  const text = ReviewDiff.sourceOf(
    ReviewDiff.pick({
      original: ReviewDiff.textOf(Contents.textOf(original)),
      current: ReviewDiff.textOf(Contents.textOf(now)),
      old: zeroBased(action.old),
      new: zeroBased(action.new),
      isAccept: isKept,
    }),
  );
  const next = !text && Contents.isGone(isKept ? now : original) ? Contents.GONE : { text };
  const [before, seen] = isKept ? [next, now] : [original, next];
  const rewrites = isKept ? [] : [{ path, was: now, now: next }];
  await Past.settle({
    session,
    kind: isKept ? "keep" : "undo",
    what: `${spanOf(action.new.length ? action.new : action.old)} of ${basename(path)}`,
    paths: [path],
    after: Contents.isSame(before, seen) ? {} : { [path]: trackedAs(session, { was, seen, before }) },
    rewrites,
    due: await dueOf(rewrites, canCommit),
  });
};

const run = async (session: string, action: ReviewAction): Promise<string[]> => {
  if (action.do === "undo") return undo(session, action);
  if (action.do === "keep") await keep(session, action);
  else if (action.do === "put-back") await Past.putBack(session, action.path);
  else if (action.do === "back" || action.do === "forward") await Past.travel(session, action.do);
  else await lines(session, action);
  return [];
};

/** Does what the user pressed, on the files and in the book. */
export const decide = (session: string, action: ReviewAction): Promise<ReviewReply> =>
  Books.inTurn(session, async (): Promise<ReviewReply> => ({ mixed: await run(session, action) })).catch(
    (error: unknown): ReviewReply => {
      if (error instanceof Refused) return { refused: error.refusal };
      throw error;
    },
  );
