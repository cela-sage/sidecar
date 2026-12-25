import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import z from "zod";
import { ProjectEdit } from "../edit.ts";
import { ProjectFiles } from "../files.ts";
import { StockIcons } from "./stock.ts";

interface Found {
  /** The folder of the part it speaks for, without the ones that only keep pictures. */
  part: string;
  path: string;
  rank: number;
}

interface Weighed extends Found {
  print: string;
  size: number;
}

const Asked = z.object({ folders: z.array(ProjectEdit.Path).max(64) });

// The best first: a favicon is square and read when tiny, and its .ico is the smallest picture of it.
const NAMES = [
  /^favicon\.svg$/i,
  /^(?:app-?|site-?)?icon\.svg$/i,
  /^(?:apple-touch-icon|appicon)[\w@.-]*\.png$/i,
  /^(?:android-chrome|favicon|icon(?:-app)?)(?:[-_.@]?\d[\w@.-]*)?\.(?:png|webp)$/i,
  /^favicon\.ico$/i,
  /^logo(?:mark)?\.(?:png|svg|webp)$/i,
  /^logo[\w@.-]*\.(?:jpe?g|png|svg|webp)$/i,
];
// The last name can be anyone's logo, so it is only for someone who asks.
const SURE = NAMES.length - 1;
const NAMED = ["favicon", "icon", "logo"].map((name) => `*${name}*`);
const SHELVES = /^(?:app|assets?|brand|icons?|images?|img|media|public|src|static|[\w-]+\.(?:appiconset|xcassets))$/i;
const SHARED = /^(?:apps|packages)$/i;

const { depthOf, partsOf } = ProjectFiles;

const partOf = (path: string): string => {
  const parts = partsOf(dirname(path));
  while (SHELVES.test(parts.at(-1) ?? "") && !SHARED.test(parts.at(-2) ?? "")) parts.pop();
  return parts.join("/");
};

const foundIn = async (folder: string): Promise<Found[]> => {
  const files = await ProjectFiles.sources(folder, NAMED);
  return files.flatMap((file) => {
    const rank = NAMES.findIndex((name) => name.test(basename(file)));
    const path = join(folder, file);
    const isFound = rank >= 0 && ProjectEdit.isPicture(path) && existsSync(path);
    return isFound ? [{ part: partOf(file), path, rank }] : [];
  });
};

/** The favicon or logo that the folders hold, the one nearest to their top where several are as good. */
const near = async (folders: string[]): Promise<string | undefined> => {
  const found = (await Promise.all(folders.map(foundIn))).flat();
  const [best] = found.toSorted((one, other) => one.rank - other.rank || depthOf(one.path) - depthOf(other.path));
  return best?.path;
};

const weighed = async (found: Found): Promise<Weighed[]> => {
  const bytes = await readFile(found.path).catch(() => undefined);
  return bytes ? [{ ...found, print: StockIcons.printOf(bytes), size: bytes.length }] : [];
};

/** The icon of every part that stands nearest to the folder's top. */
const topIn = async (folder: string): Promise<Weighed[]> => {
  const found = (await foundIn(folder)).filter(({ part, rank }) => rank < SURE && !ProjectFiles.isSample(part));
  const top = Math.min(...found.map(({ part }) => depthOf(part)));
  const icons = (await Promise.all(found.filter(({ part }) => depthOf(part) === top).map(weighed)))
    .flat()
    .filter(({ print }) => !StockIcons.holds(print))
    .toSorted((one, other) => one.rank - other.rank || other.size - one.size);
  return icons.filter(({ part }, at) => icons.findIndex((one) => one.part === part) === at);
};

/** The project's own icon, or none where the folders leave a doubt: two that differ, or only the one a starter came with. */
const own = async (folders: string[]): Promise<string | undefined> => {
  const [first, ...others] = (await Promise.all(folders.map(topIn))).flat();
  return others.every(({ print }) => print === first?.print) ? first?.path : undefined;
};

export const ProjectLogo = { Asked, near, own };
