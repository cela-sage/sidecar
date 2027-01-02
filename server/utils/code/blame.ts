import { uniq } from "es-toolkit";
import { Git } from "../../../lib/git.ts";
import type { CodeBlame, CodeBlameRun } from "../../../shared/types/code.ts";
import type { GitBlameLine } from "../../../shared/types/git/log.ts";
import type { GitCrew } from "../../../shared/types/git/person.ts";
import { Logs } from "../git/log.ts";
import { Makers } from "../git/maker/who.ts";

export interface CodeBlameAsked {
  crew: GitCrew;
  path: string;
  tree: string;
  rev?: string;
}

const isNext = (line: GitBlameLine, before?: GitBlameLine): boolean =>
  !!before && before.sha === line.sha && before.path === line.path && before.line + 1 === line.line;

const runsOf = (lines: GitBlameLine[]): CodeBlameRun[] =>
  lines.flatMap((one, at) => {
    if (isNext(one, lines[at - 1])) return [];
    const { isUncommitted, line, path, sha } = one;
    return { from: at + 1, ...(isUncommitted ? {} : { was: { line, path, sha } }) };
  });

const isNew = async (root: string, path: string): Promise<boolean> =>
  (await Git.read(root, "ls-files", "--others", "--", path)).trim() !== "";

const of = async ({ crew, path, rev, tree }: CodeBlameAsked): Promise<CodeBlame> => {
  const root = (await Git.read(tree, "rev-parse", "--show-toplevel")).trim();
  if (!rev && (await isNew(root, path))) return { commits: [], runs: [{ from: 1 }] };
  const [lines, remotes] = await Promise.all([Logs.blame({ path, rev, root }), Git.read(root, "remote")]);
  const runs = runsOf(lines);
  const revs = uniq(runs.flatMap(({ was }) => was?.sha ?? []));
  if (!revs.length) return { commits: [], runs };
  const commits = await Logs.rows({ args: ["--no-walk=unsorted"], hasRemote: !!remotes.trim(), revs, root });
  return { commits: await Makers.attach({ commits, crew, root }), runs };
};

export const CodeBlames = { of };
