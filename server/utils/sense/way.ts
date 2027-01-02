import { readFile } from "node:fs/promises";
import { relative } from "node:path";
import { orderBy, uniqBy } from "es-toolkit";
import { isInside } from "../../../lib/file.ts";
import type { CodeSenseAt, CodeSpot, CodeUse, CodeWay } from "../../../shared/types/code.ts";
import { SenseFiles, type SenseFile, type SenseSpot } from "./file.ts";
import { Readers } from "./reader.ts";

const MOST = 200;
const IMPORTS = /^[ \t]*(?:import|export)\b[^;'"]*?\bfrom\s*["'][^"']+["']/gm;

/** The lines that only bring a name in, where nobody looks for its use. */
const importsOf = (text: string): Set<number> => {
  const lineAt = (index: number): number => text.slice(0, index).split("\n").length;
  const lines = new Set<number>();
  for (const { 0: found, index } of text.matchAll(IMPORTS)) {
    const from = lineAt(index);
    for (const at of found.split("\n").keys()) lines.add(from + at);
  }
  return lines;
};

const usesOf = async ({ path, root, text }: SenseFile, spots: CodeSpot[]): Promise<CodeUse[]> => {
  const files = Map.groupBy(
    uniqBy(spots, (one) => `${one.path}:${one.line}`).filter((one) => !SenseFiles.isMade(root, one.path)),
    (one) => one.path,
  );
  const read = await Promise.all(
    [...files].map(async ([file, found]): Promise<CodeUse[]> => {
      const all = file === path ? text : await readFile(file, "utf8").catch(() => "");
      const imports = importsOf(all);
      const rows = all.split("\n");
      return found.flatMap(({ column, line }) => {
        const row = rows[line - 1];
        if (!row || imports.has(line)) return [];
        return { column, line, path: relative(root, file), start: column - 1, text: row };
      });
    }),
  );
  const own = relative(root, path);
  return orderBy(read.flat(), [({ path: one }) => one !== own, "path", "line"], ["asc", "asc", "asc"]).slice(0, MOST);
};

/** A source can begin at the dot of a class, so it is the place itself from one column before it on. */
const isAt = (source: CodeSpot, { line, name, start }: SenseSpot): boolean =>
  source.line === line && start - 1 <= source.column && source.column < start + name.length;

/** To where the name at a place is written, or where it is used when that is the place. */
const from = async (ask: CodeSenseAt): Promise<CodeWay | undefined> => {
  const file = await SenseFiles.of(ask);
  const spot = SenseFiles.spotOf(file, ask);
  if (!spot) return undefined;
  for (const reader of Readers.at(file, spot)) {
    const found = (await reader.sources(file, spot)).filter((one) => isInside(file.root, one.path));
    if (found.some((one) => one.path === file.path && isAt(one, spot)))
      return { kind: "uses", name: spot.name, uses: await usesOf(file, await reader.uses(file, spot)) };
    const source = found.find((one) => !SenseFiles.isMade(file.root, one.path)) ?? found[0];
    if (source) return { at: { ...source, path: relative(file.root, source.path) }, kind: "source" };
  }
  return undefined;
};

export const SenseWays = { from };
