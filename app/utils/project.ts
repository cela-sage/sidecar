import type { FolderScan, ProposedDomain, ProposedTeam } from "~~/shared/types/project";

export type RuleChoice = "waiting" | "proposed" | "edited";

export interface DraftTeam {
  id: string;
  name: string;
  note: string;
  rule: string;
}

export interface DraftDomain {
  id: string;
  name: string;
  note: string;
  folders: string[];
  rule: string;
  emoji?: string;
  icon?: string;
  isRuleTyped?: boolean;
  teams: DraftTeam[];
}

export interface ProjectDraft {
  folders: string[];
  name: string;
  token: string;
  isNamed: boolean;
  isTokened: boolean;
  icon?: string;
  image?: string;
  proposalId?: string;
  counted: string[];
  domains: DraftDomain[];
  isMine: boolean;
  summary: string;
  rule: string;
  ruleChoice: RuleChoice;
  seatChars: number;
}

const EMPTY: ProjectDraft = {
  folders: [],
  name: "",
  token: "",
  isNamed: false,
  isTokened: false,
  counted: [],
  domains: [],
  isMine: false,
  summary: "",
  rule: "",
  ruleChoice: "waiting",
  seatChars: 0,
};

const nameFrom = (folder = ""): string => {
  const base = folder.split("/").filter(Boolean).at(-1) ?? "";
  return `${base.slice(0, 1).toUpperCase()}${base.slice(1)}`;
};

const teamOf = ({ title, note, scope }: ProposedTeam, at: number): DraftTeam => ({
  id: `proposed-team-${at}`,
  name: title,
  note: note ?? "",
  rule: scope ?? "",
});

export interface DomainOfOptions {
  domain: ProposedDomain;
  at: number;
  teams: ProposedTeam[];
}

const domainOf = ({ domain: { name, note, folders, emoji, scope }, at, teams }: DomainOfOptions): DraftDomain => ({
  id: `proposed-${at}`,
  name,
  note,
  folders,
  rule: scope ?? "",
  ...(emoji ? { emoji } : {}),
  teams: teams.flatMap((one, n) => (one.isNew && one.home === name ? [teamOf(one, at * 100 + n)] : [])),
});

const merged = (into: DraftDomain, from: DraftDomain): DraftDomain => ({
  ...into,
  name: `${into.name} and ${from.name}`,
  note: [into.note, from.note].filter(Boolean).join(", "),
  folders: [...new Set([...into.folders, ...from.folders])],
  rule: [into.rule, from.rule].filter(Boolean).join("\n"),
  teams: [...into.teams, ...from.teams],
});

export interface KeptFromOptions {
  before: DraftDomain[];
  after: DraftDomain[];
}

const sameFolders = (one: DraftDomain, other: DraftDomain): boolean =>
  one.folders.length > 0 &&
  one.folders.length === other.folders.length &&
  one.folders.every((path) => other.folders.includes(path));

// A new proposal names its domains afresh, so a domain is matched by its name, then by its folders when the ask renamed it.
const keptFrom = ({ before, after }: KeptFromOptions): DraftDomain[] =>
  after.map((one) => {
    const was =
      before.find((old) => old.name.toLowerCase() === one.name.toLowerCase()) ??
      before.find((old) => sameFolders(old, one));
    if (!was) return one;
    return {
      ...one,
      ...(was.icon ? { icon: was.icon } : {}),
      ...(was.isRuleTyped ? { rule: was.rule, isRuleTyped: true } : {}),
    };
  });

const issueOf = ({ exists, heldBy }: FolderScan): "gone" | "taken" | undefined => {
  if (!exists) return "gone";
  return heldBy ? "taken" : undefined;
};

const foundOf = ({ isGit, hasClaude, hasReadme }: FolderScan): string[] => [
  ...(isGit ? ["git"] : []),
  ...(hasClaude ? ["CLAUDE.md"] : []),
  ...(hasReadme ? ["README"] : []),
];

const issueNoteOf = ({ exists, heldBy }: FolderScan): string | undefined => {
  if (!exists) return "This folder is gone. It may have moved.";
  return heldBy ? `Already in ${heldBy.name}, and a folder belongs to one project.` : undefined;
};

const quietNoteOf = (scan: FolderScan): string | undefined => {
  if (issueOf(scan)) return undefined;
  if (scan.inside)
    return `Inside ${scan.inside.name}'s folder. A conversation started here goes to this project, because the deepest folder wins.`;
  return foundOf(scan).length ? undefined : "Nothing to read here, so the proposal gets less from it.";
};

const summaryOf = (scans: FolderScan[]): string => {
  const noun = `${scans.length} folder${scans.length === 1 ? "" : "s"}`;
  const toFix = scans.filter(issueOf).length;
  if (toFix) return `${noun} · ${toFix} to fix`;
  const git = scans.filter((one) => one.isGit).length;
  const claude = scans.filter((one) => one.hasClaude).length;
  return `${noun} · ${git} git repo${git === 1 ? "" : "s"} · ${claude} CLAUDE.md`;
};

const starterOf = (name: string): string =>
  `# ${name}\n\nWhat this project is, in one line.\n\n## How we work here\n\nWhat every agent on ${name} should always know.\n`;

export const ProjectDrafts = {
  EMPTY,
  domainOf,
  foundOf,
  issueNoteOf,
  issueOf,
  keptFrom,
  merged,
  nameFrom,
  quietNoteOf,
  starterOf,
  summaryOf,
};
