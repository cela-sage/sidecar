import { basename, dirname, join } from "node:path";
import { countBy, uniq } from "es-toolkit";
import { Git } from "../../../../lib/git.ts";
import { readTextSafe } from "../../../../lib/file.ts";
import { plural } from "../../../../shared/utils/text.ts";
import { ProjectFiles } from "../files.ts";
import type { FolderSource } from "./read.ts";

const CODE =
  /\.(?:astro|c|cc|cpp|cs|dart|ex|exs|go|graphql|h|java|jsx?|kt|m|mjs|mm|php|prisma|proto|py|rb|rs|scala|sql|svelte|swift|tf|tsx?|vue)$/i;
const NOT_WRITTEN = /\.(?:d|gen|generated|min|spec|stories|test)\.\w+$|_test\.\w+$|(?:^|\/)migrations\//i;
const ENTRY = /^(?:app|cli|index|main|mod|routes?|schema|server)\.\w+$/i;
const COMMITS = 200;
const MOST = { chars: 2_500, each: 4, places: 40 };
const PLACE_DEPTH = 2;

/** How often the last commits changed each file, which says where the work happens. */
const changesIn = async (folder: string): Promise<Record<string, number>> => {
  const args = ["log", `-${COMMITS}`, "--format=", "--name-only", "--relative", "--", "."];
  return countBy((await Git.ask(folder, ...args))?.split("\n") ?? [], (file) => file);
};

const placesOf = (files: string[]): string => {
  const placeOf = (file: string): string => ProjectFiles.partsOf(dirname(file)).slice(0, PLACE_DEPTH).join("/") || ".";
  return Object.entries(countBy(files, placeOf))
    .toSorted(([, one], [, other]) => other - one)
    .slice(0, MOST.places)
    .map(([place, count]) => `${place}: ${plural(count, "file")}`)
    .join("\n");
};

/** The code of a folder: where it lies, and the top of the files it starts from and of the ones that change most. */
const sourcesIn = async (folder: string): Promise<FolderSource[]> => {
  const files = (await ProjectFiles.sources(folder)).filter(
    (file) => CODE.test(file) && !NOT_WRITTEN.test(file) && !ProjectFiles.isSample(file),
  );
  if (!files.length) return [];
  const changes = await changesIn(folder);
  const entries = files
    .filter((file) => ENTRY.test(basename(file)))
    .toSorted((one, other) => ProjectFiles.depthOf(one) - ProjectFiles.depthOf(other));
  const busiest = files
    .filter((file) => changes[file])
    .toSorted((one, other) => (changes[other] ?? 0) - (changes[one] ?? 0));
  const read = uniq([...entries.slice(0, MOST.each), ...busiest.slice(0, MOST.each)]).flatMap((file) => {
    const text = readTextSafe(join(folder, file))?.slice(0, MOST.chars);
    return text?.trim() ? [{ file, name: `The top of ${file}`, text }] : [];
  });
  return [{ name: "Where its code lies", text: placesOf(files) }, ...read];
};

export const FolderCode = { sourcesIn };
