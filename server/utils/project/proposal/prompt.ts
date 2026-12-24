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

export const ProposalPrompt = { chart, folderOf, lineOf, read, section };
