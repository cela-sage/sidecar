import type { FolderScan, ProposedDomain } from "~~/shared/types/project-proposal";

export type RuleChoice = "waiting" | "proposed" | "edited" | "used" | "left";

export interface DraftDomain {
  id: string;
  name: string;
  note: string;
  folders: string[];
  rule: string;
  emoji?: string;
  isRuleTyped?: boolean;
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

const CHARS_PER_TOKEN = 4;

const nameFrom = (folder = ""): string => {
  const base = folder.split("/").filter(Boolean).at(-1) ?? "";
  return `${base.slice(0, 1).toUpperCase()}${base.slice(1)}`;
};

const domainOf = ({ name, note, folders, emoji, scope }: ProposedDomain, at: number): DraftDomain => ({
  id: `proposed-${at}`,
  name,
  note,
  folders,
  rule: scope ?? "",
  ...(emoji ? { emoji } : {}),
});

const merged = (into: DraftDomain, from: DraftDomain): DraftDomain => ({
  ...into,
  name: `${into.name} and ${from.name}`,
  note: [into.note, from.note].filter(Boolean).join(", "),
  folders: [...new Set([...into.folders, ...from.folders])],
  rule: [into.rule, from.rule].filter(Boolean).join("\n"),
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

const costOf = (draft: ProjectDraft): string => {
  const rule = draft.ruleChoice === "left" ? 0 : draft.rule.length;
  const isLoaded = (one: DraftDomain): boolean => draft.ruleChoice === "used" || !!one.isRuleTyped;
  const chars = draft.domains.map((one) => draft.seatChars + rule + (isLoaded(one) ? one.rule.length : 0));
  const tokens = chars.reduce((total, one) => total + one, 0) / CHARS_PER_TOKEN;
  return tokens < 1000 ? "under 1k" : `about ${Math.round(tokens / 1000)}k`;
};

const starterOf = (name: string): string =>
  `# ${name}\n\nWhat this project is, in one line.\n\n## How we work here\n\nWhat every agent on ${name} should always know.\n`;

export const ProjectDrafts = {
  EMPTY,
  costOf,
  domainOf,
  foundOf,
  issueNoteOf,
  issueOf,
  merged,
  nameFrom,
  quietNoteOf,
  starterOf,
  summaryOf,
};
