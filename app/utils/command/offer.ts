import type { SessionCommand } from "../../../shared/types/command.ts";

export interface CommandRow {
  command: SessionCommand;
  /** The label it stands under, which a search has none of. */
  group?: string;
  /** The name that was found, which can be a second one. */
  name: string;
}

const LAST_USED = 3;
const NOT_FOUND = 4;

const byUse = (a: SessionCommand, b: SessionCommand): number => (b.usedAt ?? 0) - (a.usedAt ?? 0);
const byKind = (a: SessionCommand, b: SessionCommand): number =>
  Number(a.kind === "skill") - Number(b.kind === "skill");
const byName = (a: SessionCommand, b: SessionCommand): number => a.name.localeCompare(b.name);
const byOwner = (a: SessionCommand, b: SessionCommand): number =>
  Number(b.source === "user") - Number(a.source === "user");

const grouped = (list: SessionCommand[]): CommandRow[] => {
  const used = list
    .filter((one) => one.usedAt)
    .toSorted(byUse)
    .slice(0, LAST_USED);
  const rest = list.filter((one) => !used.includes(one));
  const groups = {
    "Last used": used,
    Commands: rest.filter((one) => one.kind === "command").toSorted(byName),
    Skills: rest.filter((one) => one.kind === "skill").toSorted((a, b) => byOwner(a, b) || byName(a, b)),
  };
  return Object.entries(groups).flatMap(([group, commands]) =>
    commands.map((command) => ({ command, group, name: command.name })),
  );
};

// The whole name, then its start, then the start of a word in it, then anywhere.
const rankOf = (name: string, needle: string): number => {
  const lower = name.toLowerCase();
  if (lower === needle) return 0;
  if (lower.startsWith(needle)) return 1;
  if (lower.split(/[:_-]/).some((word) => word.startsWith(needle))) return 2;
  return lower.includes(needle) ? 3 : NOT_FOUND;
};

// One no list offers still answers to its whole name, so Enter never runs a neighbour in its place.
const found = (command: SessionCommand, needle: string): { name: string; rank: number } | undefined =>
  [command.name, ...(command.aliases ?? [])]
    .map((name) => ({ name, rank: rankOf(name, needle) }))
    .filter(({ rank }) => (command.isUnlisted ? !rank : rank < NOT_FOUND))
    .toSorted((a, b) => a.rank - b.rank)[0];

/** The rows for what is typed after a slash: all of them in groups before a letter, then the best match first. */
const rows = (list: SessionCommand[], query: string): CommandRow[] => {
  if (!query) return grouped(list.filter((one) => !one.isUnlisted));
  const needle = query.toLowerCase();
  return list
    .flatMap((command) => {
      const best = found(command, needle);
      return best ? [{ command, ...best }] : [];
    })
    .toSorted(
      (a, b) =>
        a.rank - b.rank || byUse(a.command, b.command) || byKind(a.command, b.command) || a.name.localeCompare(b.name),
    )
    .map(({ command, name }) => ({ command, name }));
};

export const CommandOffer = { rows };
