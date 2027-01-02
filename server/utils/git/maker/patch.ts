import { uniq } from "es-toolkit";
import { Git } from "../../../../lib/git.ts";
import { Landed } from "../landed.ts";
import type { Commit } from "./note.ts";

export interface BranchPatch {
  commits: Commit[];
  patch?: string;
}

const MOST_KEPT = 5000;
const DIFF = ["diff-tree", "-p", "--full-index", "--no-ext-diff", "--no-textconv"];

const known = new Map<string, string>();

const commitOf = (line: string): Commit => {
  const [sha = "", at = "", subject = ""] = line.split("\x1f");
  return { authoredAt: Number(at) * 1000, sha, subject };
};

const idsOf = async (dir: string, diffs = ""): Promise<Map<string, string>> => {
  const { stdout } = await Git.answer({ args: ["-C", dir, "patch-id", "--stable"], input: diffs });
  return new Map(
    stdout
      .split("\n")
      .filter(Boolean)
      .map((line) => {
        const [patch = "", sha = ""] = line.split(" ");
        return [sha, patch];
      }),
  );
};

const ofCommits = async (dir: string, shas: string[]): Promise<Map<string, string>> => {
  const unread = shas.filter((sha) => !known.has(sha));
  if (unread.length) {
    const args = ["-C", dir, ...DIFF, "--stdin", "--root"];
    const { stdout } = await Git.answer({ args, input: `${unread.join("\n")}\n` });
    const ids = await idsOf(dir, stdout);
    if (known.size > MOST_KEPT) known.clear();
    for (const sha of unread) known.set(sha, ids.get(sha) ?? "");
  }
  return new Map(shas.map((sha) => [sha, known.get(sha) ?? ""]));
};

/** What a branch changes since each main it left, as the same id, which is what a squash merge puts there as one commit. */
const ofBranch = async (dir: string, tip: string): Promise<BranchPatch[]> => {
  const mains = await Landed.mainsOf(dir);
  const forks = await Promise.all(mains.map((main) => Git.forkOf(dir, main, tip)));
  const left = uniq(forks.flatMap((fork) => fork ?? [])).filter((fork) => fork !== tip);
  return Promise.all(
    left.map(async (fork) => {
      const [diff, log = ""] = await Promise.all([
        Git.ask(dir, ...DIFF, fork, tip),
        Git.ask(dir, "log", "--no-merges", "--format=%H%x1f%at%x1f%s", `${fork}..${tip}`),
      ]);
      const [patch] = (await idsOf(dir, diff && `${diff}\n`)).values();
      return { commits: log.split("\n").filter(Boolean).map(commitOf), patch };
    }),
  );
};

export const Patches = { ofBranch, ofCommits };
