import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Contents, type Content } from "./content.ts";
import { Git } from "../../../../lib/git.ts";

export interface MergeSides {
  mine: Content;
  base: Content;
  theirs: Content;
}

const SIDES = ["mine", "base", "theirs"] as const;

const threeWay = async (texts: Record<(typeof SIDES)[number], string>): Promise<Content | undefined> => {
  const dir = mkdtempSync(join(tmpdir(), "sidecar-merge-"));
  try {
    for (const side of SIDES) writeFileSync(join(dir, side), texts[side]);
    const { isOk, stdout } = await Git.answer({
      args: ["merge-file", "-p", "-q", ...SIDES.map((side) => join(dir, side))],
    });
    return isOk ? { text: stdout } : undefined;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
};

/** What `theirs` did to `base`, done to `mine` too, and undefined where both changed the same lines. */
const of = async ({ mine, base, theirs }: MergeSides): Promise<Content | undefined> => {
  if (Contents.isSame(base, theirs) || Contents.isSame(mine, theirs)) return mine;
  if (Contents.isSame(mine, base)) return theirs;
  if (Contents.isGone(mine) || Contents.isGone(base) || Contents.isGone(theirs)) return undefined;
  return threeWay({ mine: mine.text, base: base.text, theirs: theirs.text });
};

export const Merge = { of };
