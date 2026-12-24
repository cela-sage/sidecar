import type { Dirent } from "node:fs";
import { readdir } from "node:fs/promises";
import { join } from "node:path";
import z from "zod";
import { ProjectEdit } from "./edit.ts";

interface Found {
  entry: Dirent;
  path: string;
}

const Asked = z.object({ folders: z.array(ProjectEdit.Path).max(64) });

// The best first: a favicon is square and read when tiny, and its .ico is the smallest picture of it.
const NAMES = [
  /^favicon\.svg$/i,
  /^(?:app-?|site-?)?icon\.svg$/i,
  /^(?:apple-touch-icon|appicon)[\w@.-]*\.png$/i,
  /^(?:android-chrome|favicon|icon)[\w@.-]*\.(?:png|webp)$/i,
  /^favicon\.ico$/i,
  /^logo(?:mark)?\.svg$/i,
  /^logo[\w@.-]*\.(?:jpe?g|png|svg|webp)$/i,
];
const MADE = new Set(["build", "coverage", "dist", "node_modules", "out", "target", "vendor"]);
const DEEPEST = 5;
const MOST_FOLDERS = 400;

const rankOf = ({ entry }: Found): number => NAMES.findIndex((pattern) => pattern.test(entry.name));
const isLogo = (one: Found): boolean => one.entry.isFile() && rankOf(one) >= 0 && ProjectEdit.isPicture(one.path);
const isSource = ({ entry }: Found): boolean =>
  entry.isDirectory() && !entry.name.startsWith(".") && !MADE.has(entry.name);

const inside = async (folder: string): Promise<Found[]> => {
  const entries = await readdir(folder, { withFileTypes: true }).catch(() => []);
  return entries.map((entry) => ({ entry, path: join(folder, entry.name) }));
};

/** The favicon or logo that the folders hold, the one nearest to their top where several are as good. */
const near = async (folders: string[]): Promise<string | undefined> => {
  const logos: Found[] = [];
  let level = folders;
  for (let depth = 0; level.length && depth <= DEEPEST; depth += 1) {
    const found = (await Promise.all(level.slice(0, MOST_FOLDERS).map(inside))).flat();
    logos.push(...found.filter(isLogo));
    level = found.filter(isSource).map(({ path }) => path);
  }
  const [best] = logos.toSorted((one, other) => rankOf(one) - rankOf(other));
  return best?.path;
};

export const ProjectLogo = { Asked, near };
