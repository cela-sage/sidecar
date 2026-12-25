import { mkdirSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { Projects } from "../../../lib/project/store.ts";
import { FolderTrust } from "../../../lib/project/trust.ts";
import { realOf, Sidecar } from "../../../lib/sidecar/paths.ts";
import { errorText } from "../../../lib/text.ts";
import type { Seat } from "../../../shared/types/conversation/status.ts";
import type { Project, Role } from "../../../shared/types/workstream/state.ts";
import { GitPlace } from "../git/place.ts";

const AT_HOME: readonly Role[] = ["EA", "DL", "SL", "AL"];

const root = (): string => realOf(join(Sidecar.home(), "projects"));

// Claude Code takes trust in a repository for all of it, so a config folder the user keeps in git is not Sidecar's to accept.
const open = async (project: Project): Promise<string> => {
  const home = join(root(), project.key);
  mkdirSync(home, { recursive: true });
  if (await GitPlace.at(home)) return project.folder;
  await FolderTrust.give(root());
  return home;
};

/** Where a seat opens when nobody names a folder: Chief of Staff and the leads in Sidecar's own folder for the project, anyone else in the project's first. */
const folderFor = async ({ role, project: key }: Seat): Promise<string | undefined> => {
  const project = Projects.find(key);
  if (!project || !role || !AT_HOME.includes(role)) return project?.folder;
  return open(project).catch((error: unknown) => {
    console.error(`[launch] ${project.key} opens in ${project.folder}: ${errorText(error)}`);
    return project.folder;
  });
};

/** Where a seat starts afresh: one that opened in the project's first folder only for want of its own moves there. */
const folderAgain = async (seat: Seat, cwd: string): Promise<string> =>
  cwd === Projects.find(seat.project)?.folder ? ((await folderFor(seat)) ?? cwd) : cwd;

/** The folder the user knows a conversation by, which is the project's first where it opened in Sidecar's own for it. */
const shownFor = (cwd: string): string =>
  (dirname(cwd) === root() ? Projects.find(basename(cwd))?.folder : undefined) ?? cwd;

export const ProjectHome = { folderAgain, folderFor, shownFor };
