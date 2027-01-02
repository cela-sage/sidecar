import { Git } from "../../../lib/git.ts";
import type { CodeLogRow } from "../../../shared/types/code.ts";
import type { GitLogRow } from "../../../shared/types/git/log.ts";
import { filled } from "../../../shared/utils/filled.ts";

export interface CodeMerge {
  authoredAt: number;
  sha: string;
  subject: string;
}

export interface CodeMergeRow {
  row: CodeLogRow;
  tip: CodeMerge;
}

const MERGED = /^Merge pull request #(\d+) from /;

const recordsOf = (raw: string): string[][] =>
  raw
    .split("\0")
    .filter(Boolean)
    .map((one) => one.split("\x1f"));

interface Shown {
  format: string;
  root: string;
  shas: string[];
}

const shown = async ({ format, root, shas }: Shown): Promise<string[][]> => {
  if (!shas.length) return [];
  return recordsOf(await Git.read(root, "log", "--no-walk=unsorted", "-z", `--format=${format}`, ...shas));
};

/** GitHub titles a merge after the branch, so each one takes its PR's title, and the tip it brought says who made it. */
const read = async (root: string, rows: GitLogRow[]): Promise<CodeMergeRow[]> => {
  const merges = rows.filter((one) => one.parents.length > 1);
  const [bodies, tips] = await Promise.all([
    shown({
      format: "%H%x1f%b",
      root,
      shas: merges.filter((one) => MERGED.test(one.subject)).map((one) => one.sha),
    }),
    shown({ format: "%H%x1f%at%x1f%s", root, shas: merges.flatMap((one) => one.parents[1] ?? []) }),
  ]);
  const titles = new Map(bodies.map(([sha = "", body = ""]) => [sha, body.trim().split("\n")[0]]));
  const made = new Map(
    tips.map(([sha = "", at = "0", subject = ""]) => [sha, { authoredAt: Number(at) * 1000, sha, subject }]),
  );
  return rows.map((row) => {
    const pull = Number(MERGED.exec(row.subject)?.[1] ?? 0);
    const title = titles.get(row.sha) || row.subject;
    return { row: { ...row, subject: title, ...filled({ pull }) }, tip: made.get(row.parents[1] ?? "") ?? row };
  });
};

export const CodeMerges = { read };
