import { realpathSync } from "node:fs";
import { dirname, join } from "node:path";
import { uniq } from "es-toolkit";
import { isDir, isInside } from "../../../../lib/file.ts";
import { Git } from "../../../../lib/git.ts";
import type { SenseFile } from "../file.ts";

export interface FoundLine {
  line: number;
  path: string;
  text: string;
}

interface Grep {
  args: string[];
  dir: string;
  names: string[];
  text: string;
}

const LONGEST = 2000;
const STYLES = ["*.css", "*.less", "*.scss"];
const MARKUP = ["*.htm", "*.html", "*.vue"];
const SCRIPTS = ["*.js", "*.jsx", "*.ts", "*.tsx"];
const PACKAGE = /@(?:forward|import|use)\s+(?:url\()?["']((?:@[\w.-]+\/)?\w[\w.-]*)(?=["'/])/;

const grep = async ({ args, dir, names, text }: Grep): Promise<FoundLine[]> => {
  const printed = await Git.ask(dir, "grep", "-nzIF", ...args, "-e", text, "--", ...names);
  return (printed ?? "").split("\n").flatMap((row) => {
    const [path, line, found] = row.split("\0");
    return path && found && found.length < LONGEST ? { line: Number(line), path: join(dir, path), text: found } : [];
  });
};

/** The lines of the checkout that hold a text, the open file's own first and as the editor has them. */
const inCheckout = async ({ path, root, text: own }: SenseFile, text: string): Promise<FoundLine[]> => {
  const names = [...STYLES, ...MARKUP, ...SCRIPTS];
  const found = await grep({ args: ["--untracked"], dir: root, names, text });
  const here = own.split("\n").flatMap((row, at) => (row.includes(text) ? { line: at + 1, path, text: row } : []));
  return [...here, ...found.filter((one) => one.path !== path)];
};

const folderOf = (from: string, { name, root }: { name: string; root: string }): string | undefined => {
  const folder = join(from, "node_modules", name);
  if (isDir(folder)) return realpathSync(folder);
  return from !== root && isInside(root, from) ? folderOf(dirname(from), { name, root }) : undefined;
};

/** The lines that hold a text in the styles of the packages that the checkout imports. */
const inPackages = async ({ root }: SenseFile, text: string): Promise<FoundLine[]> => {
  const args = ["--untracked"];
  const lines = (
    await Promise.all(
      ["@import", "@use", "@forward"].map((word) =>
        grep({ args, dir: root, names: [...STYLES, ...MARKUP], text: word }),
      ),
    )
  ).flat();
  const folders = lines.flatMap(({ path, text: row }) => {
    const [, name] = PACKAGE.exec(row) ?? [];
    return (name && folderOf(dirname(path), { name, root })) ?? [];
  });
  const found = await Promise.all(uniq(folders).map((dir) => grep({ args: ["--no-index"], dir, names: STYLES, text })));
  return found.flat();
};

export const StyleSearch = { inCheckout, inPackages };
