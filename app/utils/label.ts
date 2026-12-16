import { When } from "./when.ts";

export const homePath = (cwd: string): string => {
  const home = cwd.match(/^\/Users\/[^/]+/)?.[0];
  return home ? `~${cwd.slice(home.length)}` : cwd;
};

const SIZE_UNITS = [
  { unit: "kilobyte", from: 1024 },
  { unit: "megabyte", from: 1024 * 1024 },
  { unit: "gigabyte", from: 1024 * 1024 * 1024 },
] as const;

export const sizeLabel = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  const { unit, from } = SIZE_UNITS.findLast((one) => bytes >= one.from) ?? SIZE_UNITS[0];
  return new Intl.NumberFormat(undefined, {
    maximumFractionDigits: from >= 1024 * 1024 ? 1 : 0,
    style: "unit",
    unit,
    unitDisplay: "short",
  }).format(bytes / from);
};

export const basename = (path: string): string => {
  return path.split("/").filter(Boolean).at(-1) ?? path;
};

/** Slugs are the fallback when an artifact carries no title of its own. */
export const deslug = (slug: string): string => {
  const words = slug.replace(/[-_]+/g, " ").trim();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : slug;
};

export const relativeAge = (stamp?: string, now: number = Date.now()): string => When.age(stamp, now);

/** "user" is the seed's own word for the person at the keyboard; the design shows the author as YOU. */
export const authorOf = (by: string): string => {
  return by === "user" ? "you" : by;
};

export const plural = (count: number, noun: string): string => {
  return `${count} ${noun}${count === 1 ? "" : "s"}`;
};

export const andList = (names: string[]): string =>
  names.length < 2 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;

/** Flattens first: a prompt's newlines would otherwise survive into a one-line label. */
export const shorten = (text: string, max: number): string => {
  const flat = text.replace(/\s+/g, " ").trim();
  return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat;
};
