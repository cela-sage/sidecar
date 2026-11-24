import { Titles, type RoleTitle } from "./titles.ts";

export interface DomainPlaces {
  words: Set<string>;
  teams: Map<string, string>;
}

const isLead = (title: RoleTitle): boolean => title.role === "DL" || title.role === "SL";

// One seat, one domain: a lead naming none is placed only while the project has a single domain.
const homeOf = (title: RoleTitle, { words, teams }: DomainPlaces): string | undefined => {
  const said = Titles.wordAfterRole(title) ?? "";
  if (words.has(said)) return said;
  const team = teams.get(said);
  if (team) return team;
  const [only] = words;
  return isLead(title) && words.size === 1 ? only : undefined;
};

export interface SeatedOnOptions {
  title: RoleTitle;
  word: string;
  places: DomainPlaces;
}

const seatOf = (title: RoleTitle, places: DomainPlaces): string | undefined =>
  isLead(title) ? homeOf(title, places) : undefined;

const isSeatedOn = ({ title, word, places }: SeatedOnOptions): boolean => seatOf(title, places) === word;

const isAdrift = (title: RoleTitle, places: DomainPlaces): boolean => isLead(title) && !homeOf(title, places);

export const DomainSeats = { homeOf, isAdrift, isSeatedOn, seatOf };
