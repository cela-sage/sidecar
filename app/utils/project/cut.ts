import { ProjectDrafts, type DraftDomain, type DraftTeam, type DraftTexts, type ProjectDraft } from "./draft";

export interface ChartCut {
  domains: DraftDomain[];
  names: string[];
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
  const isDue = isHome || isNamedIn(one.rule, names);
  return { ...(isDue ? ProjectDrafts.unwritten(one) : one), note: noteWithout(one.note, names) };
};

const textsWithout = (texts: DraftTexts, names: string[]): DraftTexts =>
  isNamedIn(Object.values(texts.takes).join("\n"), names) ? { ...texts, isDue: true } : texts;

const made = ({ domains, homeId, names }: ChartCut): DraftDomain[] =>
  domains.map((one) => {
    const { id, teams, texts } = one;
    const isHome = id === homeId;
    return {
      ...withoutNames(one, { isHome, names }),
      ...(texts ? { texts: isHome ? { ...texts, isDue: true } : textsWithout(texts, names) } : {}),
      teams: teams.map((team) => withoutNames(team, { isHome: false, names })),
    };
  });

const piecesOf = (domains: DraftDomain[]): DraftTeam[] => domains.flatMap((one) => [one, ...one.teams]);

const goneFrom = ({ cut, domains }: Pick<ProjectDraft, "cut" | "domains">): string[] =>
  cut.filter((name) => !piecesOf(domains).some((one) => ProjectDrafts.isSame(one.name, name)));

const without = (domains: DraftDomain[], names: string[]): DraftDomain[] => {
  const isLeft = ({ name }: DraftTeam): boolean => !names.some((one) => ProjectDrafts.isSame(one, name));
  return domains.filter(isLeft).flatMap((one) => {
    const teams = one.teams.filter(isLeft);
    return teams.length || !one.teams.length ? [{ ...one, teams }] : [];
  });
};

export const ChartCuts = { goneFrom, isNamedIn, made, piecesOf, textsWithout, without };
