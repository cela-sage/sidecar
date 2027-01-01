import { dirname, join } from "node:path";
import { difference, differenceBy, partition, uniq, uniqBy } from "es-toolkit";
import { isInside } from "../../../lib/file.ts";
import { Projects } from "../../../lib/project/store.ts";
import { FolderTrust } from "../../../lib/project/trust.ts";
import type { Layer } from "../../../lib/rule/layers.ts";
import { configRoot, realOf } from "../../../lib/sidecar/paths.ts";
import type { Seat } from "../../../shared/types/conversation/status.ts";
import { liveSessions } from "../conversation/list/index.ts";
import { RuleImports, type RuleSource } from "./imports.ts";

const NAMES = ["CLAUDE.md", join(".claude", "CLAUDE.md"), "CLAUDE.local.md"];
// An import past this stays a line the agent reads for itself, so the pages of a start keep room for the rest.
const IMPORTED_CHARS = 30_000;
const HEAD =
  "The CLAUDE.md files of the folders above your project's, from the top down, and the files that these and your project's own import with `@path`. Each CLAUDE.md holds, with what it imports, for everything under its folder. Where two disagree, go by the one closer to the file you work on, and a project folder's own CLAUDE.md is closer than those above it. An `@path` that isn't here names another file, seen from the folder it stands in, so read that when your work touches it.";

export interface AboveFile extends RuleSource {
  folder: string;
  from?: string;
}

interface Opened {
  cwd: string;
  takesImports: boolean;
}

const foldersOver = (path: string): string[] => {
  const over = dirname(path);
  return dirname(over) === over ? [] : [...foldersOver(over), over];
};

const filesIn = (folder: string): AboveFile[] =>
  NAMES.map((name) => join(folder, name))
    .filter((path) => !isInside(realOf(configRoot()), path))
    .flatMap((path) => RuleImports.read(path) ?? [])
    .flatMap((root) => [
      { ...root, folder },
      ...RuleImports.of({ folder, from: root }).map((one) => ({ ...one, folder, from: root.path })),
    ]);

const everyIn = (folders: string[]): AboveFile[] => {
  const own = folders.map(realOf);
  return uniq([...own.flatMap(foldersOver), ...own]).flatMap(filesIn);
};

const realPathOf = ({ path }: AboveFile): string => realOf(path);

const files = (folders: string[]): AboveFile[] => uniqBy(everyIn(folders), realPathOf);

/** Claude Code reads the folders over the one an agent opens in and each one added beside it, and imports from inside the first. */
const leftOut = (folders: string[], opened?: Opened): AboveFile[] => {
  const cwd = opened && realOf(opened.cwd);
  const read = [...folders.map(realOf), ...(cwd ? [...foldersOver(cwd), cwd] : [])];
  const [loaded, others] = partition(everyIn(folders), ({ folder, from, path }) => {
    if (!read.includes(folder)) return false;
    return !from || !!opened?.takesImports || (!!cwd && isInside(cwd, path));
  });
  return uniqBy(differenceBy(others, loaded, realPathOf), realPathOf);
};

const fitting = (found: AboveFile[]): AboveFile[] => {
  let room = IMPORTED_CHARS;
  return found.filter(({ from, text }) => {
    if (!from) return true;
    if (text.length > room) return false;
    room -= text.length;
    return true;
  });
};

const blockOf = ({ from, path, text }: AboveFile): string =>
  `<claude-md path="${path}"${from ? ` imported-by="${from}"` : ""}>\n${text}\n</claude-md>`;

const openedAt = async (key: string): Promise<Opened | undefined> => {
  const [session] = liveSessions({ scope: "live", only: [key] });
  return session?.cwd
    ? { cwd: session.cwd, takesImports: await FolderTrust.takesImports(realOf(session.cwd)) }
    : undefined;
};

const layer = async (key: string, seat: Seat): Promise<Layer | undefined> => {
  const project = Projects.find(seat.project);
  if (!project) return undefined;
  const folders = difference(project.folders, await FolderTrust.shutOf(project.folders));
  const found = fitting(leftOut(folders, await openedAt(key)));
  return found.length
    ? { level: "above", of: project.name, text: [HEAD, ...found.map(blockOf)].join("\n\n") }
    : undefined;
};

export const AboveRules = { files, layer };
