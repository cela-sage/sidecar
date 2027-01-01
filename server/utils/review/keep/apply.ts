import type { ReviewPastKind } from "../../../../shared/types/review.ts";
import { filesNamed } from "../../../../shared/utils/file.ts";
import { Fixes } from "../../person/fix.ts";
import { keyOf } from "../../conversation/list/paths.ts";
import { Recommit, type HeadChange, type TextChange } from "../../git/change/recommit.ts";
import { Contents } from "./content.ts";
import { ByHand } from "./hand.ts";
import { Refused } from "./refused.ts";
import { Tells } from "./tell.ts";

export interface Rewrite {
  session: string;
  kind: ReviewPastKind;
  rewrites: readonly TextChange[];
  due: readonly HeadChange[];
}

const isStill = ({ path, was }: TextChange): boolean => {
  const now = Contents.at(path);
  return !!now && Contents.isSame(now, was);
};

const commitAll = async (changes: readonly HeadChange[], message: string): Promise<void> => {
  for (const [root, own] of Map.groupBy(changes, (change) => change.root))
    await Recommit.commit({ root, changes: own, message });
};

const told = ({ session, kind, rewrites, due }: Rewrite): string => {
  const names = rewrites.map(({ path, now }) => `${path}${Contents.isGone(now) ? " (deleted)" : ""}`).join(", ");
  const did = kind === "undo" ? "undid your changes to" : "put your changes back in";
  const commit = due.length ? " Lines that were committed went with a new commit." : "";
  const keep = kind === "undo" && Fixes.isKeptBy(keyOf(session)) ? ` ${Fixes.KEEP}` : "";
  return `The user ${did} ${names} in Sidecar.${commit} Read a file again before you edit it.${keep}`;
};

/** The commit goes first, so one git refuses leaves the files as they are. */
export const apply = async (rewrite: Rewrite): Promise<void> => {
  const { session, kind, rewrites, due } = rewrite;
  if (!rewrites.length) return;
  const moved = rewrites.filter((one) => !isStill(one)).map(({ path }) => path);
  if (moved.length) throw new Refused("changed-since", { paths: moved });
  const paths = due.map(({ path }) => path);
  const message = `${kind === "undo" ? "revert" : "restore"}: changes to ${filesNamed(paths)}`;
  await commitAll(due, message).catch((error: unknown) => {
    throw new Refused("commit-failed", { paths, why: error instanceof Error ? error.message : undefined });
  });
  for (const { path, now } of rewrites) Contents.write(path, now);
  ByHand.rewritten(session, rewrites);
  Tells.tell(session, told(rewrite));
};
