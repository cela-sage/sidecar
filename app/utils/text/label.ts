import { upperFirst } from "es-toolkit";
import { When, type Moment } from "../../../shared/utils/when.ts";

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

// A tag is as wide as its words, so a long name is cut here at a word, never by the tag's box.
export const cutAtWord = (text: string, most = 36): string => {
  if (text.length <= most) return text;
  const space = text.lastIndexOf(" ", most);
  const cut = space > 0 ? text.slice(0, space) : text.slice(0, most);
  return `${cut.replace(/[\s,;:.-]+$/, "")}…`;
};

export const basename = (path: string): string => {
  return path.split("/").filter(Boolean).at(-1) ?? path;
};

export const capital = (text: string): string => upperFirst(text);

/** Slugs are the fallback when an artifact carries no title of its own. */
export const deslug = (slug: string): string => {
  const words = slug.replace(/[-_]+/g, " ").trim();
  return capital(words) || slug;
};

export const relativeAge = (stamp?: string, now: number = Date.now()): string => When.age(stamp, now);

export interface PastLineOptions {
  at?: Moment;
  branch?: string;
  folder?: string;
  size?: string;
}

// A past conversation reads its facts in one order wherever it is listed: how long ago, its branch, then its folder.
export const pastLine = ({ at, branch, folder, size }: PastLineOptions): string =>
  [When.age(at), branch, size, folder].filter(Boolean).join(" · ");

/** "user" is the seed's own word for the person at the keyboard; the design shows the author as YOU. */
export const authorOf = (by: string): string => {
  return by === "user" ? "you" : by;
};

const COUNTS = "No One Two Three Four Five Six Seven Eight Nine Ten Eleven Twelve".split(" ");

/** A count that opens a sentence, in words as far as twelve. */
export const countWord = (count: number): string => COUNTS[count] ?? String(count);
