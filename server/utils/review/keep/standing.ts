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
  now?: Content;
}

export interface Standing {
  original: Content;
  now: Content;
  isClean: boolean;
  mixedWith?: string[];
}

const isLeftBy = ({ session, path, now }: Required<StandingAt>): boolean => {
  const seen = Books.of(session).files[path]?.seen;
  const content = seen && Books.contentOf(session, seen);
  return !!content && Contents.isSame(content, now);
};

const othersAt = ({ session, path, now }: Required<StandingAt>): string[] =>
  Books.holding(path).filter((other) => other !== session && isLeftBy({ session: other, path, now }));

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
