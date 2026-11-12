import { execFileSync } from "node:child_process";
import { dirname } from "node:path";

import { Lists } from "./lists.ts";

const git = (...args: string[]): string => execFileSync("git", args, { encoding: "utf8" });

const renames = new Map(
  [
    ...git("diff", "--cached", "--find-renames", "--diff-filter=R", "--name-status", "-z").matchAll(
      /R\d*\0([^\0]+)\0([^\0]+)\0/g,
    ),
  ].map(([, from = "", to = ""]) => [from, to]),
);

const indexed = new Set(git("ls-files", "-z").split("\0").map(dirname));
const targets = new Map<string, Set<string>>();
for (const [from, to] of renames) {
  targets.set(dirname(from), new Set([...(targets.get(dirname(from)) ?? []), dirname(to)]));
}
const folders = new Map(
  [...targets]
    .filter(([from, [to, ...more]]) => !more.length && to !== from && !indexed.has(from))
    .map(([from, [to = ""]]) => [from, to]),
);

const carry = (path: string): string => renames.get(path) ?? folders.get(path) ?? path;
const moved = (path: string): boolean => carry(path) !== path;

const eslint = Lists.eslint.read();
const structure = Lists.structure.read();
const prettier = Lists.prettier.read();

Lists.eslint.write(Object.fromEntries(Object.entries(eslint).map(([path, rules]) => [carry(path), rules])));
Lists.structure.write({
  ...structure,
  misses: Object.fromEntries(
    Object.entries(structure.misses).map(([rule, paths]) => [rule, paths.map(carry).toSorted()]),
  ),
});
Lists.prettier.write({ ...prettier, paths: prettier.paths.map(carry) });

const counts = [
  [Lists.eslint.path, Object.keys(eslint).filter(moved).length],
  [Lists.structure.path, Object.values(structure.misses).flat().filter(moved).length],
  [Lists.prettier.path, prettier.paths.filter(moved).length],
];
console.log(
  `${renames.size} staged renames: ${counts.map(([path, count]) => `${count} paths carried in ${path}`).join(", ")}`,
);
