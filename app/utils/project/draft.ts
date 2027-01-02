import { uniq } from "es-toolkit";
import type { LookColor } from "~~/shared/types/look";
import type {
  ChartNames,
  ChartWay,
  ProposedChart,
  ProposedDomain,
  ProposedFace,
  ProposedTeam,
} from "~~/shared/types/project";
import type { ChartSuggestion, VoiceName, VoicePick } from "~~/shared/utils/project";
import type { Outfit } from "~~/shared/utils/look";
import { Workstreams } from "~~/shared/utils/workstream/name";
import { NameIcon } from "../name-icon";
import { DraftLeads, type DraftLead } from "./lead";
import type { DraftText } from "./talk";

export type DraftStep = "chart" | "folders" | "name" | "reading" | "running" | "voices";

export type FlowStep = DraftStep | "setup";

export interface DraftTeam {
  id: string;
  name: string;
  note: string;
  rule: string;
  isRuleTyped?: boolean;
}

export interface DraftTexts {
  takes: Record<VoiceName, string>;
  voice: VoicePick["name"];
  own?: { label: string; line: string; told: string };
  isDue?: boolean;
}

export interface DraftOutfit extends Outfit {
  name: string;
  isAsked?: boolean;
}

export interface DraftDomain extends DraftTeam {
  folders: string[];
  lead: string;
  color: LookColor;
  teams: DraftTeam[];
  icon?: string;
  outfit?: DraftOutfit;
  texts?: DraftTexts;
  isMine?: boolean;
}

export interface DraftChart extends ChartWay {
  domains: DraftDomain[];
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
  leadTexts?: DraftTexts;
  way?: ChartWay;
  other?: DraftChart;
  cut: string[];
  isAwaiting: boolean;
  proposed: ProposedFace;
  step: DraftStep;
  summary: string;
  rule: string;
  isRuleTyped: boolean;
  suggestions: ChartSuggestion[];
  talk: DraftText[];
}

const EMPTY: ProjectDraft = {
  folders: [],
  name: "",
  token: "",
  isNamed: false,
  isTokened: false,
  counted: [],
  domains: [],
  cut: [],
  isAwaiting: false,
  proposed: {},
  step: "folders",
  summary: "",
  rule: "",
  isRuleTyped: false,
  suggestions: [],
  talk: [],
};

const wordsOf = (text: string): string[] => text.split(/[^\p{L}\p{N}]+/u).filter(Boolean);

const nameFrom = (folder = ""): string => {
  const base = folder.split("/").filter(Boolean).at(-1) ?? "";
  return wordsOf(base).map(capital).join(" ");
};

const TAG_MOST = 5;
const TAG_CUT = 4;

const tagOf = (name: string): string => {
  const [first = "", ...rest] = wordsOf(name);
  const letters = rest.length ? [first, ...rest].map((word) => word.charAt(0)).join("") : first;
  return (letters.length > TAG_MOST ? letters.slice(0, TAG_CUT) : letters).toUpperCase();
};

const HEADING = /^#[ \t]+.*/;

const titled = (rule: string, name: string): string => rule.replace(HEADING, () => `# ${name}`);

const renamed = ({ name, rule }: Pick<DraftTeam, "name" | "rule">, next: string): string =>
  rule.split("\n", 1)[0]?.trimEnd() === `# ${name}`.trimEnd() ? titled(rule, next) : rule;

// The server opens a channel for each, so two names that make one channel name are one there.
const isSame = (one: string, other: string): boolean => Workstreams.slugOf(one) === Workstreams.slugOf(other);

const newTeam = (name: string, note = ""): DraftTeam => ({ id: crypto.randomUUID(), name, note, rule: "" });

const unwritten = <T extends DraftTeam>(one: T): T => (one.isRuleTyped ? one : { ...one, rule: "" });

const leadOf = ({ color, lead }: DraftDomain): DraftLead => ({ color, name: lead });

export interface NewDomainOptions {
  name: string;
  taken: DraftDomain[];
  note?: string;
}

const newDomain = ({ name, note, taken }: NewDomainOptions): DraftDomain => {
  const { color, name: lead } = DraftLeads.pick({ domain: name, taken: taken.map(leadOf) });
  return { ...newTeam(name, note), color, folders: [], isMine: true, lead, teams: [] };
};

const amended = (domains: DraftDomain[], { change, id }: { change: Partial<DraftDomain>; id: string }): DraftDomain[] =>
  domains.map((one) => {
    if (one.id === id) return { ...one, ...change };
    if (!one.teams.some((team) => team.id === id)) return one;
    return { ...one, teams: one.teams.map((team) => (team.id === id ? { ...team, ...change } : team)) };
  });

const teamIds = ({ teams }: DraftDomain): string => teams.map(({ id }) => id).join();

const homesOf = (domains: DraftDomain[]): Map<string, string> =>
  new Map(domains.flatMap(({ id, teams }) => teams.map((team): [string, string] => [team.id, id])));

// Undo brings back who is on the chart, so what was written since stays, unless it was written for another chart.
const restored = (past: DraftDomain[], now: DraftDomain[]): DraftDomain[] => {
  const written = new Map(now.flatMap((one) => [one, ...one.teams]).map((one) => [one.id, one]));
  const homes = homesOf(now);
  const fresh = <T extends DraftTeam>(one: T): T => {
    const { isRuleTyped, name, rule } = written.get(one.id) ?? one;
    return name === one.name && rule ? { ...one, isRuleTyped, rule } : one;
  };
  return past.map((one) => {
    const teams = one.teams.map((team) =>
      homes.get(team.id) === one.id || written.get(team.id)?.isRuleTyped ? fresh(team) : team,
    );
    const last = now.find(({ id }) => id === one.id);
    if (last && teamIds(last) !== teamIds(one)) return { ...(last.isRuleTyped ? fresh(one) : one), teams };
    const landed = last?.outfit?.isAsked ? undefined : last?.outfit;
    const outfit = one.outfit?.name === one.name ? one.outfit : landed;
    const texts = last?.texts ?? one.texts;
    return { ...fresh(one), ...filled({ outfit, texts }), teams };
  });
};

type Unled = Omit<DraftDomain, "color" | "lead"> & Partial<Pick<DraftDomain, "color" | "lead">>;

const teamOf = ({ title, note = "" }: ProposedTeam): DraftTeam => ({ ...newTeam(title), note });

const domainOf = ({ name, note, folders, icon }: ProposedDomain, teams: ProposedTeam[]): Unled => ({
  ...newTeam(name),
  ...(icon && NameIcon.isIcon(icon) ? { icon } : {}),
  folders,
  note,
  teams: teams.filter((one) => one.home === name).map(teamOf),
});

const merged = (into: DraftDomain, from: DraftDomain): DraftDomain => ({
  ...into,
  folders: uniq([...into.folders, ...from.folders]),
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
}

const kept = <T extends DraftTeam>(was: T, now: T): T => ({
  ...now,
  id: was.id,
  ...(was.isRuleTyped ? { isRuleTyped: true, rule: was.rule } : {}),
});

const sameFolders = (one: DraftDomain, other: Unled): boolean =>
  one.folders.length > 0 && [...one.folders].sort().join() === [...other.folders].sort().join();

const withLeads = (domains: Unled[]): DraftDomain[] => {
  const taken = domains.flatMap(({ color, lead }) => (color && lead ? [{ color, name: lead }] : []));
  return domains.map((one) => {
    const { color, lead } = one;
    if (color && lead) return { ...one, color, lead };
    const made = DraftLeads.pick({ domain: one.name, taken });
    taken.push(made);
    return { ...one, color: made.color, lead: made.name };
  });
};

const adopted = ({ before, domains, teams }: AdoptedOptions): DraftDomain[] => {
  const left = new Set(before);
  const next = domains.map((one): Unled => {
    const fresh = domainOf(one, teams);
    const pool = [...left];
    const was = pool.find((old) => isSame(old.name, fresh.name)) ?? pool.find((old) => sameFolders(old, fresh));
    if (!was) return fresh;
    left.delete(was);
    const { color, icon = fresh.icon, isMine, lead, outfit, texts } = was;
    const kids = fresh.teams.map((team) => {
      const same = was.teams.find((old) => isSame(old.name, team.name));
      return same ? kept(same, team) : team;
    });
    const own = filled({ icon, isMine, outfit, texts });
    return { ...kept(was, fresh), color, lead, teams: kids, ...own };
  });
  return withLeads([...next, ...[...left].filter((one) => one.isMine)]);
};

const chartOf = ({ domains, teams, ...way }: ProposedChart): DraftChart => ({
  ...way,
  domains: adopted({ before: [], domains, teams }),
});

const namesOf = (domains: DraftDomain[]): ChartNames =>
  domains.map(({ name, note, teams }) => ({
    name,
    note,
    teams: teams.map((one) => ({ name: one.name, note: one.note })),
  }));

const PROJECT = "project";

export const ProjectDrafts = {
  PROJECT,
  EMPTY,
  adopted,
  amended,
  chartOf,
  isSame,
  merged,
  nameFrom,
  namesOf,
  newDomain,
  newTeam,
  renamed,
  restored,
  tagOf,
  titled,
  unwritten,
};
