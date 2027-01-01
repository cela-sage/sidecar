import { dirname, join } from "node:path";
import { difference, uniq } from "es-toolkit";
import { isInside, readTextSafe } from "../../../lib/file.ts";
import { Projects } from "../../../lib/project/store.ts";
import { FolderTrust } from "../../../lib/project/trust.ts";
import type { Layer } from "../../../lib/rule/layers.ts";
import { RuleStore } from "../../../lib/rule/store.ts";
import { configRoot, realOf } from "../../../lib/sidecar/paths.ts";
import type { Seat } from "../../../shared/types/conversation/status.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { liveSessions } from "../conversation/list/index.ts";

const NAMES = ["CLAUDE.md", join(".claude", "CLAUDE.md"), "CLAUDE.local.md"];
const HEAD =
  "The CLAUDE.md files of the folders above your project's, from the top down. Each holds for everything under its folder. Where two disagree, go by the one closer to the file you work on, and a project folder's own CLAUDE.md is closer than all of these. An `@path` in one names another file, seen from the folder it stands in, so read that when your work touches it.";

export interface AboveAsk {
  folders: string[];
  cwd?: string;
}

export interface AboveFile {
  folder: string;
  path: string;
  text: string;
}

const foldersOver = (path: string): string[] => {
  const over = dirname(path);
  return dirname(over) === over ? [] : [...foldersOver(over), over];
};

const filesIn = (folder: string): AboveFile[] =>
  NAMES.map((name) => join(folder, name))
    .filter((path) => !isInside(realOf(configRoot()), path))
    .map((path) => ({ folder, path, text: RuleStore.bodyOf({ text: readTextSafe(path) ?? "" }) }))
    .filter(({ text }) => text);

/** Claude Code reads every folder over the one an agent opens in, and of a folder added beside it only that folder's own. */
const files = ({ folders, cwd }: AboveAsk): AboveFile[] => {
  const own = folders.map(realOf);
  const opened = cwd ? [...foldersOver(realOf(cwd)), realOf(cwd)] : [];
  return difference(uniq(own.flatMap(foldersOver)), [...own, ...opened]).flatMap(filesIn);
};

const blockOf = ({ path, text }: AboveFile): string => `<claude-md path="${path}">\n${text}\n</claude-md>`;

const layer = async (key: string, seat: Seat): Promise<Layer | undefined> => {
  const project = Projects.find(seat.project);
  if (!project) return undefined;
  const [session] = liveSessions({ scope: "live", only: [key] });
  const folders = difference(project.folders, await FolderTrust.shutOf(project.folders));
  const found = files({ folders, ...filled({ cwd: session?.cwd }) });
  return found.length
    ? { level: "above", of: project.name, text: [HEAD, ...found.map(blockOf)].join("\n\n") }
    : undefined;
};

export const AboveRules = { files, layer };
