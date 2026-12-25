import { maxBy } from "es-toolkit";
import type { GitLogRow, GitMaker, GitPerson } from "../../../shared/types/git.ts";
import type { ParsedTurn } from "../conversation/turn/receipts.ts";

export interface GitMakersOptions {
  rows: GitLogRow[];
  people: GitPerson[];
  paths: string[];
  turnsOf: (key: string) => ParsedTurn[];
}

interface Committed {
  person: GitPerson;
  text: string;
  turn: number;
  at: number;
}

const FRESH_MS = 20_000;
const CLOCK_SKEW_MS = 60_000;
const COMMIT_COMMAND = /\bgit\b[^\n]*\bcommit\b/;

const seen = new Map<string, { at: number; commits: Committed[] }>();

const commitsOf = (person: GitPerson, turnsOf: GitMakersOptions["turnsOf"]): Committed[] => {
  const held = seen.get(person.key);
  if (held && Date.now() - held.at < FRESH_MS) return held.commits;
  const commits = turnsOf(person.key).flatMap(({ receipt }) =>
    receipt.ran
      .filter((one) => !one.failed && COMMIT_COMMAND.test(one.command))
      .map((one) => ({ at: receipt.at, person, text: one.command, turn: receipt.turn })),
  );
  seen.set(person.key, { at: Date.now(), commits });
  return commits;
};

const isIn = (cwd: string, paths: string[]): boolean =>
  paths.some((path) => cwd === path || cwd.startsWith(`${path}/`));

const makerOf = (row: GitLogRow, commits: Committed[]): GitMaker | undefined => {
  const hits = commits.filter((one) => one.text.includes(row.subject) && one.at <= row.at + CLOCK_SKEW_MS);
  const latest = maxBy(hits, ({ at }) => at);
  if (!latest) return undefined;
  const { born, isAgent, key, name, role } = latest.person;
  return { born, isAgent, key, name, role, turn: latest.turn };
};

const attach = ({ paths, people, rows, turnsOf }: GitMakersOptions): GitLogRow[] => {
  const commits = people.filter((one) => isIn(one.cwd, paths)).flatMap((one) => commitsOf(one, turnsOf));
  return commits.length ? rows.map((row) => ({ ...row, maker: makerOf(row, commits) })) : rows;
};

export const Makers = { attach };
