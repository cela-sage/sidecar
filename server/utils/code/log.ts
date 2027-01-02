import { orderBy } from "es-toolkit";
import { Git } from "../../../lib/git.ts";
import type { CodeLogFilter, CodeLogPage, CodeLogRow } from "../../../shared/types/code.ts";
import type { GitLogRow } from "../../../shared/types/git/log.ts";
import type { GitCrew } from "../../../shared/types/git/person.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { Landed } from "../git/landed.ts";
import { Logs } from "../git/log.ts";
import { Makers } from "../git/maker/who.ts";
import { Repo } from "../git/repo.ts";
import { CodeMerges } from "./merges.ts";

export interface CodeLogAsked {
  crew: GitCrew;
  filter: CodeLogFilter;
  root: string;
  skip?: number;
  tips: string[];
  isAll?: boolean;
}

interface Reading extends Required<Omit<CodeLogAsked, "crew">> {
  hasRemote: boolean;
  main: string;
  mains: string[];
}

interface RowsAsked {
  args: string[];
  revs: string[];
}

const PAGE = 100;
const OWN_MOST = 200;
const ENOUGH = 30;
const SCANNED_MOST = 2000;

const isBy =
  ({ author, maker }: CodeLogFilter) =>
  (row: CodeLogRow): boolean => {
    if (maker) return row.maker?.key === maker;
    return !author || (!row.maker && row.author === author);
  };

const without = (mains: string[]): string[] => mains.map((main) => `^${main}`);

const named = async ({ crew, root }: CodeLogAsked, rows: CodeLogRow[]): Promise<CodeLogRow[]> => {
  const merges = await CodeMerges.read(root, rows);
  const made = await Makers.attach({ commits: merges.map((one) => one.tip), crew, root });
  return merges.map(({ row }, at) => ({ ...row, ...filled({ maker: made[at]?.maker }) }));
};

// A commit two branches share belongs to the lower of them, which has the fewest.
const ownersOf = async ({ mains, root, tips }: Reading): Promise<Map<string, string>> => {
  const held = await Promise.all(
    tips.map(async (tip) => {
      const raw = await Git.read(root, "rev-list", `--max-count=${OWN_MOST}`, tip, ...without(mains));
      return { shas: raw.split("\n").filter(Boolean), tip };
    }),
  );
  const longestFirst = orderBy(held, [({ shas }) => shas.length], ["desc"]);
  return new Map(longestFirst.flatMap(({ shas, tip }) => shas.map((sha): [string, string] => [sha, tip])));
};

const rowsFrom = (
  { filter: { path, text }, hasRemote, root }: Reading,
  { args, revs }: RowsAsked,
): Promise<GitLogRow[]> =>
  Logs.rows({
    args: [...args, ...(text ? ["-i", "--fixed-strings", `--grep=${text}`] : [])],
    hasRemote,
    paths: path ? [path] : [],
    revs,
    root,
  });

const withOwners = (rows: GitLogRow[], owners: Map<string, string>): CodeLogRow[] =>
  rows.map((row) => ({ ...row, ...filled({ of: owners.get(row.sha) }) }));

/** The first tip is the branch that is asked for, and the others are the ones it builds on. */
const ownOf = async (reading: Reading, owners: Map<string, string>): Promise<CodeLogRow[]> => {
  const { mains, skip, tips } = reading;
  const [tip] = tips;
  if (!tip || skip) return [];
  const args = ["--topo-order", `--max-count=${OWN_MOST}`, ...without(mains)];
  return withOwners(await rowsFrom(reading, { args, revs: [tip] }), owners);
};

// Main reads as one line, where each PR is one row, but a filter looks at the commits inside them too.
const trunkOf = async ({ filter, isAll, main, mains, root, tips }: Reading): Promise<RowsAsked> => {
  if (isAll) return { args: [], revs: [main, ...tips] };
  const [tip] = tips;
  const fork = tip && (await Git.ask(root, "merge-base", tip, ...mains))?.split("\n")[0];
  return { args: Object.keys(filter).length ? [] : ["--first-parent"], revs: [fork || main] };
};

const shownOf = async (asked: CodeLogAsked, rows: CodeLogRow[]): Promise<CodeLogRow[]> =>
  (await named(asked, rows)).filter(isBy(asked.filter));

const single = async (asked: CodeLogAsked, { sha, ...reading }: Reading & { sha: string }): Promise<CodeLogPage> => {
  const { hasRemote, root } = reading;
  const [rows, owners] = await Promise.all([
    Logs.rows({ args: ["--max-count=1"], hasRemote, revs: [sha], root }),
    ownersOf(reading),
  ]);
  return { rows: await shownOf(asked, withOwners(rows, owners)) };
};

/** An agent's commits are only known once each was looked at, so it reads on until it has enough of them to show. */
const many = async (asked: CodeLogAsked, reading: Reading): Promise<CodeLogPage> => {
  const { isAll, skip } = reading;
  const [{ args, revs }, owners] = await Promise.all([trunkOf(reading), ownersOf(reading)]);
  const own = isAll ? [] : await ownOf(reading, owners);
  const rows = await shownOf(asked, own);
  for (let at = skip; ; at += PAGE) {
    const read = await rowsFrom(reading, { args: [...args, `--max-count=${PAGE + 1}`, `--skip=${at}`], revs });
    rows.push(...(await shownOf(asked, withOwners(read.slice(0, PAGE), owners))));
    if (read.length <= PAGE) return { rows };
    if (rows.length >= ENOUGH || at - skip >= SCANNED_MOST) return { next: at + PAGE, rows };
  }
};

const page = async (given: CodeLogAsked): Promise<CodeLogPage> => {
  const asked = { ...given, filter: filled(given.filter) };
  const { filter, isAll = false, root, skip = 0, tips } = asked;
  const [name, mains, remotes] = await Promise.all([Repo.mainOf(root), Landed.mainsOf(root), Git.read(root, "remote")]);
  const main = (name && (await Git.shaOf(root, `refs/heads/${name}`))) ?? mains[0] ?? "HEAD";
  const reading: Reading = { filter, hasRemote: !!remotes.trim(), isAll, main, mains, root, skip, tips };
  const sha = filter.text && (await Logs.hashOf(root, filter.text));
  return sha ? single(asked, { ...reading, sha }) : many(asked, reading);
};

export const CodeLog = { page };
