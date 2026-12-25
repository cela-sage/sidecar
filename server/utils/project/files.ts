import { readdir } from "node:fs/promises";
import { dirname, join, relative } from "node:path";
import { Git } from "../../../lib/git.ts";

const MADE = new Set(["build", "coverage", "dist", "node_modules", "out", "target", "vendor"]);
const SAMPLES = /^(?:demos?|e2e|examples?|fixtures|playgrounds?|samples?|stories|templates?|tests?|__\w+__)$/i;
const DEEPEST = 6;
const MOST_FOLDERS = 400;
const GIT_MS = 5_000;

const partsOf = (path: string): string[] => path.split("/").filter((one) => one && one !== ".");

/** How many folders deep it lies, itself counted. */
const depthOf = (path: string): number => partsOf(path).length;

const isSource = (name: string): boolean => !name.startsWith(".") && !MADE.has(name);

/** An example or a test, which speaks for something else than the project. */
const isSample = (path: string): boolean => partsOf(path).some((one) => SAMPLES.test(one));

const walked = async (folder: string): Promise<string[]> => {
  const paths: string[] = [];
  let level = [folder];
  for (let depth = 0; level.length && depth < DEEPEST; depth += 1) {
    const read = level.slice(0, MOST_FOLDERS).map(async (dir) => {
      const entries = await readdir(dir, { withFileTypes: true }).catch(() => []);
      paths.push(...entries.filter((one) => one.isFile()).map(({ name }) => relative(folder, join(dir, name))));
      return entries.filter((one) => one.isDirectory() && isSource(one.name)).map(({ name }) => join(dir, name));
    });
    level = (await Promise.all(read)).flat();
  }
  return paths;
};

/** The files a person put in a folder, by their paths in it. Git leaves out what a build made, and gives only the names asked for. */
const sources = async (folder: string, names: string[] = []): Promise<string[]> => {
  const only = names.map((name) => `:(icase)${name}`);
  const args = ["-C", folder, "ls-files", "-coz", "--exclude-standard", "--", ...only];
  const { isOk, stdout } = await Git.answer({ args, timeoutMs: GIT_MS });
  const files = isOk ? stdout.split("\0").filter(Boolean) : await walked(folder);
  return files.filter((file) => partsOf(dirname(file)).every(isSource));
};

export const ProjectFiles = { depthOf, isSample, partsOf, sources };
