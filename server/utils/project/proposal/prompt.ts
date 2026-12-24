import { basename } from "node:path";
import type { ChartNames, FolderRead } from "../../../../shared/types/project.ts";

const section = (heading: string, lines: string[]): string[] =>
  lines.length ? [`# ${heading}\n\n${lines.join("\n")}`] : [];

const read = (reads: FolderRead[]): string[] =>
  section(
    "What was read",
    reads
      .filter((one) => one.digest)
      .map(({ name, digest, notes }) => `## ${name}\n${digest}${notes ? `\n${notes}` : ""}\n`),
  );

const lineOf = ({ name, note }: { name: string; note: string }): string => `- ${name}${note ? `: ${note}` : ""}`;

const folderOf = (path: string): string => `- ${basename(path)}`;

const chart = (current: ChartNames): string[] =>
  current.map((one) => [lineOf(one), ...one.teams.map((team) => `  ${lineOf(team)}`)].join("\n"));

/** What the user cut, which was read with everything else and would come back in what is written. */
const gone = (names: string[]): string[] =>
  section(
    "What the user took off the chart",
    names.map((name) => `- ${name}`),
  );

export const ProposalPrompt = { chart, folderOf, gone, lineOf, read, section };
