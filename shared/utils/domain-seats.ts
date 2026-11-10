import { Titles, type RoleTitle } from "./titles.ts";

export interface DomainPlaces {
  words: Set<string>;
  teams: Map<string, string>;
}

const homeOf = (title: RoleTitle, { words, teams }: DomainPlaces): string | undefined => {
  const said = Titles.wordAfterRole(title) ?? "";
  return words.has(said) ? said : teams.get(said) || undefined;
};

const isSeatedOn = (title: RoleTitle, word: string, places: DomainPlaces): boolean => {
  if (title.role !== "DL" && title.role !== "SL") return false;
  const home = homeOf(title, places);
  return !home || home === word;
};

export const DomainSeats = { homeOf, isSeatedOn };
