import { ProjectDrafts, type DraftDomain, type DraftTeam, type ProjectDraft } from "./draft";

export interface ChartCut {
  domains: DraftDomain[];
  /** What left the chart. */
  names: string[];
  /** The domain it was in. */
  homeId?: string;
}

const PARTS = /,\s*(?:and\s+)?|\s+and\s+/;

const spaced = (text: string): string => ` ${(text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).join(" ")} `;

const isNamedIn = (text: string, names: string[]): boolean => names.some((name) => spaced(text).includes(spaced(name)));

const noteWithout = (note: string, names: string[]): string => {
  if (!isNamedIn(note, names)) return note;
  const left = note
    .split(PARTS)
    .filter((part) => !isNamedIn(part, names))
    .join(", ");
  return note === capital(note) ? capital(left) : left;
};

const withoutNames = <T extends DraftTeam>(one: T, { isHome, names }: { isHome: boolean; names: string[] }): T => {
  const isDue = !one.isRuleTyped && (isHome || isNamedIn(one.rule, names));
  return { ...one, note: noteWithout(one.note, names), ...(isDue ? { rule: "" } : {}) };
};

const textsWithout = ({ id, texts }: DraftDomain, { homeId, names }: ChartCut): Pick<DraftDomain, "texts"> => {
  if (!texts) return {};
  const isDue = id === homeId || isNamedIn(Object.values(texts.takes).join("\n"), names);
  return { texts: isDue ? { ...texts, isDue } : texts };
};

/** The chart after a cut. Whatever spoke of what left is due again, but a rule the user typed stays theirs. */
const made = (cut: ChartCut): DraftDomain[] =>
  cut.domains.map((one) => ({
    ...withoutNames(one, { isHome: one.id === cut.homeId, names: cut.names }),
    ...textsWithout(one, cut),
    teams: one.teams.map((team) => withoutNames(team, { isHome: false, names: cut.names })),
  }));

/** What the user took off the chart and did not bring back. */
const goneFrom = ({ cut, domains }: ProjectDraft): string[] => {
  const here = domains.flatMap((one) => [one, ...one.teams]);
  return cut.filter((name) => !here.some((one) => ProjectDrafts.isSame(one.name, name)));
};

export const ChartCuts = { goneFrom, isNamedIn, made };
