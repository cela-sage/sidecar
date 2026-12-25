import type { BumperRecommendationResult } from "conventional-recommended-bump";

type Commit = BumperRecommendationResult["commits"][number];

const SECTIONS = ["Added", "Changed", "Fixed"] as const;
type Section = (typeof SECTIONS)[number];

export interface CommitKind {
  type: string;
  scope?: string;
  section: Section;
}

/** The commits that move the version, the strongest first. */
const KINDS: CommitKind[] = [
  { type: "feat", section: "Added" },
  { type: "fix", section: "Fixed" },
  { type: "perf", section: "Changed" },
  { type: "revert", section: "Changed" },
  { type: "refactor", section: "Changed" },
  { type: "build", section: "Changed" },
  { type: "chore", scope: "deps", section: "Changed" },
];

/** GitHub writes a pull request's title under this line, so a merge reads as a commit named by that title. */
const MERGES = {
  mergePattern: /^Merge pull request #(\d+) from \S+$/,
  mergeCorrespondence: ["pull"],
};

const sectionOf = (commits: Commit[]): Section | undefined =>
  KINDS.find(({ type, scope }) => commits.some((one) => one.type === type && (!scope || one.scope === scope)))?.section;

const lineOf = ({ subject, header, pull }: Commit): string => {
  const [, title = "", squashed] = /^(.*?)(?: \(#(\d+)\))?$/.exec(subject ?? header ?? "") ?? [];
  const number = pull ?? squashed;
  const link = number ? ` ([#${number}](../../pull/${number}))` : "";
  return `- ${title.charAt(0).toUpperCase()}${title.slice(1)}${link}`;
};

export interface EntryOptions {
  version: string;
  commits: Commit[];
  mergedBy: (merge: string) => string[];
}

// A pull request is told once, by its title, so the commits it brought are left out.
const entryOf = ({ version, commits, mergedBy }: EntryOptions): string => {
  const brought = new Map(commits.flatMap(({ hash, merge }) => (hash && merge ? [[hash, mergedBy(hash)]] : [])));
  const isBrought = new Set([...brought.values()].flat());
  const told = commits.flatMap((commit) => {
    const { hash } = commit;
    if (!hash || isBrought.has(hash)) return [];
    const own = new Set(brought.get(hash));
    const section = sectionOf([commit]) ?? sectionOf(commits.filter((one) => !!one.hash && own.has(one.hash)));
    return section ? [{ section, line: lineOf(commit) }] : [];
  });
  const parts = SECTIONS.flatMap((section) => {
    const lines = told.flatMap((one) => (one.section === section ? [one.line] : []));
    return lines.length ? [`### ${section}\n\n${lines.join("\n")}\n`] : [];
  });
  return [`## ${version}\n`, ...parts].join("\n");
};

/** The entry goes on top, and takes in what someone wrote under Unreleased by hand. */
const withEntry = (changelog: string, entry: string): string =>
  changelog.replace(/^(?:## Unreleased\n+|(?=## \d))/m, () => `${entry}\n`);

export const Changelog = { KINDS, MERGES, entryOf, withEntry };
