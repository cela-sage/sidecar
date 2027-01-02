import { Git } from "../../../../lib/git.ts";
import type { CodeOutcome } from "../../../../shared/types/code.ts";
import { Landed } from "../../git/landed.ts";
import { Logs } from "../../git/log.ts";
import { Makers } from "../../git/maker/who.ts";
import { gitCrewOf } from "../../git/route.ts";

export interface CodeCommitsAsked {
  args: string[];
  key: string;
  revs: string[];
  root: string;
}

export interface CodeLeftAsked {
  others: string[];
  root: string;
  sha: string;
}

const SHOWN_MOST = 200;

const read = async ({ args, key, revs, root }: CodeCommitsAsked): Promise<CodeOutcome["commits"]> => {
  const rows = await Logs.rows({ args: [`--max-count=${SHOWN_MOST}`, ...args], hasRemote: false, revs, root });
  return Makers.attach({ commits: rows, crew: gitCrewOf(key), root });
};

/** Where a commit left these, or an empty tree where it never did, so a compare shows every file. */
const leftFrom = async ({ others, root, sha }: CodeLeftAsked): Promise<string> =>
  (others.length && (await Git.ask(root, "merge-base", sha, ...others))?.split("\n")[0]) || Logs.EMPTY_TREE;

const leftMain = async (root: string, sha: string): Promise<string> =>
  leftFrom({ others: await Landed.mainsOf(root), root, sha });

export const CodeCommits = { leftFrom, leftMain, read };
