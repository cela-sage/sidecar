import type { ChartSuggestion } from "~~/shared/utils/project";
import type { DraftDomain } from "./draft";

export interface FittingOptions {
  canAdd: boolean;
  domains: DraftDomain[];
  gone: string[];
  suggestions: ChartSuggestion[];
}

type Homes = Map<string, string>;

const MOST = 2;

const keyOf = (name: string): string => name.trim().toLowerCase();

const homesOf = (domains: DraftDomain[]): Homes =>
  new Map(
    domains.flatMap(({ name, teams }) =>
      [name, ...teams.map((one) => one.name)].map((one) => [keyOf(one), keyOf(name)]),
    ),
  );

const isDomain = (homes: Homes, name: string): boolean => homes.get(name) === name;

const after = (homes: Homes, change: ChartSuggestion["does"][number]): Homes | undefined => {
  const name = keyOf(change.name);
  if (change.kind === "add") {
    const home = change.home ? keyOf(change.home) : name;
    return homes.has(name) || (change.home && !isDomain(homes, home)) ? undefined : new Map([...homes, [name, home]]);
  }
  const into = keyOf(change.into);
  const home = homes.get(name);
  if (!home || home === into || !isDomain(homes, into)) return undefined;
  return new Map([...homes].map(([one, its]) => [one, one === name || its === name ? into : its]));
};

const fitting = ({ canAdd, domains, gone, suggestions }: FittingOptions): ChartSuggestion[] => {
  const cut = new Set(gone.map(keyOf));
  const fits = ({ does }: ChartSuggestion): boolean => {
    let homes: Homes | undefined = homesOf(domains);
    for (const change of does) {
      if (change.kind === "add" && (cut.has(keyOf(change.name)) || (!change.home && !canAdd))) return false;
      homes = homes && after(homes, change);
    }
    return !!homes;
  };
  return suggestions.filter(fits).slice(0, MOST);
};

export const ChartSuggestions = { fitting };
