import type { ProposalAsk, ProposedDomain, ProposedTeam } from "~~/shared/types/project";
import { Workstreams } from "~~/shared/utils/workstream/name";
import { LeadNames } from "./lead";

export interface DraftTeam {
  id: string;
  name: string;
  note: string;
  rule: string;
  isRuleTyped?: boolean;
}

export interface DraftDomain extends DraftTeam {
  folders: string[];
  /** Who leads it. The name is picked here because the face is drawn from it, and the lead starts under it. */
  lead: string;
  teams: DraftTeam[];
  emoji?: string;
  icon?: string;
  /** Added by the user, so a new proposal keeps it. */
  isMine?: boolean;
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
  /** The folders the domains were proposed from. */
  counted: string[];
  domains: DraftDomain[];
  /** Chief of Staff is on it, so what it proposes next replaces the domains. */
  isAwaiting: boolean;
  summary: string;
  rule: string;
  isRuleTyped: boolean;
}

const EMPTY: ProjectDraft = {
  folders: [],
  name: "",
  token: "",
  isNamed: false,
  isTokened: false,
  counted: [],
  domains: [],
  isAwaiting: false,
  summary: "",
  rule: "",
  isRuleTyped: false,
};

const nameFrom = (folder = ""): string => {
  const base = folder.split("/").filter(Boolean).at(-1) ?? "";
  return `${base.slice(0, 1).toUpperCase()}${base.slice(1)}`;
};

// The server opens a channel for each, so two names that make one channel name are one there.
const isSame = (one: string, other: string): boolean => Workstreams.slugOf(one) === Workstreams.slugOf(other);

const newTeam = (name: string): DraftTeam => ({ id: crypto.randomUUID(), name, note: "", rule: "" });

const newDomain = (name: string, taken: DraftDomain[]): DraftDomain => ({
  ...newTeam(name),
  folders: [],
  isMine: true,
  lead: LeadNames.pick(taken.map((one) => one.lead)),
  teams: [],
});

const amended = (domains: DraftDomain[], { change, id }: { change: Partial<DraftTeam>; id: string }): DraftDomain[] =>
  domains.map((one) => {
    if (one.id === id) return { ...one, ...change };
    if (!one.teams.some((team) => team.id === id)) return one;
    return { ...one, teams: one.teams.map((team) => (team.id === id ? { ...team, ...change } : team)) };
  });

// A rule written since the change stays, because undo brings back who is on the chart and not what they read.
const restored = (past: DraftDomain[], now: DraftDomain[]): DraftDomain[] => {
  const rules = new Map(now.flatMap((one) => [one, ...one.teams]).map((one) => [one.id, one]));
  const fresh = <T extends DraftTeam>(one: T): T => {
    const { isRuleTyped, name, rule } = rules.get(one.id) ?? one;
    return name === one.name && rule ? { ...one, isRuleTyped, rule } : one;
  };
  return past.map((one) => ({ ...fresh(one), teams: one.teams.map(fresh) }));
};

const teamOf = ({ title, note, scope }: ProposedTeam): DraftTeam => ({
  ...newTeam(title),
  note: note ?? "",
  rule: scope ?? "",
});

const domainOf = ({ name, note, folders, emoji, scope }: ProposedDomain, teams: ProposedTeam[]): DraftDomain => ({
  ...newTeam(name),
  ...(emoji ? { emoji } : {}),
  folders,
  lead: "",
  note,
  rule: scope ?? "",
  teams: teams.filter((one) => one.isNew && one.home === name).map(teamOf),
});

// A drop of one domain on another joins them, and Chief of Staff writes the rule of the two as one.
const merged = (into: DraftDomain, from: DraftDomain): DraftDomain => ({
  ...into,
  folders: [...new Set([...into.folders, ...from.folders])],
  name: `${into.name} and ${from.name}`,
  note: [into.note, from.note].filter(Boolean).join(", "),
  rule: "",
  isRuleTyped: false,
  teams: [...into.teams, ...from.teams],
});

export interface AdoptedOptions {
  before: DraftDomain[];
  domains: ProposedDomain[];
  teams: ProposedTeam[];
  /** The chart as the ask found it, so what the user changed while Chief of Staff thought stays changed. */
  asked?: ProposalAsk;
}

const kept = <T extends DraftTeam>(was: T, now: T): T => ({
  ...now,
  id: was.id,
  ...(was.isRuleTyped || !now.rule ? { isRuleTyped: was.isRuleTyped, rule: was.rule } : {}),
});

const sameFolders = (one: DraftDomain, other: DraftDomain): boolean =>
  one.folders.length > 0 && [...one.folders].sort().join() === [...other.folders].sort().join();

const withLeads = (domains: DraftDomain[]): DraftDomain[] => {
  const taken = domains.map((one) => one.lead).filter(Boolean);
  return domains.map((one) => {
    if (one.lead) return one;
    const lead = LeadNames.pick(taken);
    taken.push(lead);
    return { ...one, lead };
  });
};

// A proposal names everything afresh, so a domain is matched by its name, then by its folders when the ask renamed it, and keeps its lead.
const adopted = ({ before, domains, teams, asked }: AdoptedOptions): DraftDomain[] => {
  const left = new Set(before);
  const wasAsked = (name: string): boolean => !!asked?.current.some((one) => isSame(one.name, name));
  const matched = domains.map((one) => {
    const next = domainOf(one, teams);
    const pool = [...left];
    const was = pool.find((old) => isSame(old.name, next.name)) ?? pool.find((old) => sameFolders(old, next));
    if (!was) return next;
    left.delete(was);
    const { icon, isMine, lead } = was;
    const kids = next.teams.map((team) => {
      const same = was.teams.find((old) => isSame(old.name, team.name));
      return same ? kept(same, team) : team;
    });
    return { ...kept(was, next), lead, teams: kids, ...(icon ? { icon } : {}), ...(isMine ? { isMine } : {}) };
  });
  const known = new Set(before.map((one) => one.id));
  const stay = matched.filter((one) => known.has(one.id) || !wasAsked(one.name));
  const mine = [...left].filter((one) => (asked ? !wasAsked(one.name) : one.isMine));
  return withLeads([...stay, ...mine]);
};

const starterOf = (name: string): string =>
  `# ${name}\n\nWhat this project is, in one line.\n\n## How we work here\n\nWhat every agent on ${name} should always know.\n`;

export const ProjectDrafts = {
  EMPTY,
  adopted,
  amended,
  isSame,
  merged,
  nameFrom,
  newDomain,
  newTeam,
  restored,
  starterOf,
};
