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

export const deslug = (slug: string): string => {
  const words = slug.replace(/[-_]+/g, " ").trim();
  return capital(words) || slug;
};

export interface PastLineOptions {
  at?: Moment;
  branch?: string;
  folder?: string;
  size?: string;
}

export const pastLine = ({ at, branch, folder, size }: PastLineOptions): string =>
  [When.age(at), branch, size, folder].filter(Boolean).join(" · ");

export const authorOf = (by: string): string => {
  return by === "user" ? "you" : by;
};

const COUNTS = "No One Two Three Four Five Six Seven Eight Nine Ten Eleven Twelve".split(" ");

export const countWord = (count: number): string => COUNTS[count] ?? String(count);
