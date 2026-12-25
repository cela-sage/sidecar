import { join } from "node:path";
import { existsSync } from "node:fs";
import { Faces } from "../../conversation/list/avatar.ts";
import { keyOf } from "../../conversation/list/paths.ts";
import { Books } from "./book.ts";
import { Contents, type Content } from "./content.ts";
import { Merge } from "./merge.ts";
import { filled } from "../../../../shared/utils/filled.ts";

export interface StandingAt {
  session: string;
  path: string;
  /** What the file holds, read from the disk where it is left out. */
  now?: Content;
}

export interface Standing {
  original: Content;
  now: Content;
  /** False where someone else changed the same lines since. */
  isClean: boolean;
  mixedWith?: string[];
}

/** Whether another conversation's agent was the one who left the file as it is now. */
const isLeftBy = ({ session, path, now }: Required<StandingAt>): boolean => {
  const seen = Books.of(session).files[path]?.seen;
  const content = seen && Books.contentOf(session, seen);
  return !!content && Contents.isSame(content, now);
};

/** The conversations whose agent left the file as it is now. */
const othersAt = ({ session, path, now }: Required<StandingAt>): string[] =>
  Books.holding(path).filter((other) => other !== session && isLeftBy({ session: other, path, now }));

/** The file before the agent beside the file now, with what others changed in between on both sides. One a branch switch took away has neither. */
const of = async ({ session, path, now = Contents.at(path) }: StandingAt): Promise<Standing | undefined> => {
  const tracked = Books.of(session).files[path];
  const before = tracked && Books.contentOf(session, tracked);
  if (!before || !now || (tracked.root && !existsSync(join(tracked.root, ".git")))) return undefined;
  const seen = tracked.seen ? Books.contentOf(session, tracked.seen) : now;
  if (!seen || (Contents.isGone(now) && !Contents.isGone(seen))) return undefined;
  const original = await Merge.of({ mine: before, base: seen, theirs: now });
  const mixedWith =
    tracked.mixedWith ??
    (original
      ? undefined
      : othersAt({ session, path, now }).flatMap((other) => Faces.all().get(keyOf(other))?.name ?? []));
  return { original: original ?? before, now, isClean: !!original, ...filled({ mixedWith }) };
};

const isSettled = ({ original, now }: Standing): boolean => Contents.isSame(original, now);

export const Standings = { isSettled, of, othersAt };
