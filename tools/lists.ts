import { readFileSync, writeFileSync } from "node:fs";

import z from "zod";

const Eslint = z.record(z.string(), z.record(z.string(), z.object({ count: z.int() })));
type Eslint = z.infer<typeof Eslint>;

const Structure = z.object({
  "prettier-ignored": z.int(),
  misses: z.record(z.string(), z.array(z.string())),
});
type Structure = z.infer<typeof Structure>;

interface Prettier {
  head: string[];
  paths: string[];
}

const ESLINT = "eslint-suppressions.json";
const STRUCTURE = "structure-suppressions.json";
const PRETTIER = ".prettierignore";

const byKey = ([a]: [string, unknown], [b]: [string, unknown]): number => (a < b ? -1 : 1);

export const Lists = {
  eslint: {
    path: ESLINT,
    read: (): Eslint => Eslint.parse(JSON.parse(readFileSync(ESLINT, "utf8"))),
    write: (list: Eslint): void =>
      writeFileSync(ESLINT, JSON.stringify(Object.fromEntries(Object.entries(list).toSorted(byKey)), undefined, 2)),
  },
  structure: {
    path: STRUCTURE,
    read: (): Structure => Structure.parse(JSON.parse(readFileSync(STRUCTURE, "utf8"))),
    write: (list: Structure): void => writeFileSync(STRUCTURE, `${JSON.stringify(list, undefined, 2)}\n`),
  },
  prettier: {
    path: PRETTIER,
    read: (): Prettier => {
      const lines = readFileSync(PRETTIER, "utf8").trimEnd().split("\n");
      const header = lines.findIndex((line) => line.startsWith("# Failed prettier"));
      const at = header < 0 ? lines.length : header + 1;
      const paths = lines
        .slice(at)
        .filter(Boolean)
        .map((line) => line.slice(1).replaceAll(/\\([[\]])/g, "$1"));
      return { head: lines.slice(0, at), paths };
    },
    write: ({ head, paths }: Prettier): void => {
      const listed = paths.map((path) => `/${path.replaceAll(/[[\]]/g, "\\$&")}`).toSorted();
      writeFileSync(PRETTIER, `${[...head, ...listed].join("\n")}\n`);
    },
  },
};
