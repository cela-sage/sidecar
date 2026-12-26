import { mkdirSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { Projects } from "../../../lib/project/store.ts";
import { FolderTrust } from "../../../lib/project/trust.ts";
import { realOf, Sidecar } from "../../../lib/sidecar/paths.ts";
import { errorText } from "../../../lib/text.ts";
import type { Seat } from "../../../shared/types/conversation/status.ts";
import type { Role } from "../../../shared/types/workstream/state.ts";
import { GitPlace } from "../git/place.ts";

const AT_HOME: readonly Role[] = ["PL", "DL", "SL", "AL"];
const OF_NO_PROJECT: readonly Role[] = ["EA", "OA"];

const root = (): string => realOf(join(Sidecar.home(), "projects"));

// Claude Code takes trust in a repository for all of it, so a config folder the user keeps in git is not Sidecar's to accept.
const open = async (home: string): Promise<string | undefined> => {
  mkdirSync(home, { recursive: true });
  if (await GitPlace.at(home)) return undefined;
  await FolderTrust.give(root());
  return home;
};

/** Sidecar's own folder a seat opens in. Chief of Staff and its little ones get the one over every project's, because Claude Code starts nobody in the user's home. */
const ownFor = ({ role, project }: Seat): string | undefined => {
  const seats = project ? AT_HOME : OF_NO_PROJECT;
  return role && seats.includes(role) ? join(root(), project ?? "") : undefined;
};

/** Where a seat opens when nobody names a folder: Sidecar's own for it, or its project's first. */
const folderFor = async (seat: Seat): Promise<string | undefined> => {
  const own = ownFor(seat);
  const project = own && !seat.project ? Projects.list()[0] : Projects.find(seat.project);
  if (!own || (seat.project && !project)) return project?.folder;
  const opened = await open(own).catch((error: unknown) => {
    console.error(`[launch] ${own} did not open: ${errorText(error)}`);
    return undefined;
  });
  return opened ?? project?.folder;
};

/** Where a seat starts afresh: one that opened in the project's first folder only for want of its own moves there. */
const folderAgain = async (seat: Seat, cwd: string): Promise<string> =>
  cwd === Projects.find(seat.project)?.folder ? ((await folderFor(seat)) ?? cwd) : cwd;

/** The folder the user knows a conversation by, which is the project's first where it opened in Sidecar's own for it. */
const shownFor = (cwd: string): string =>
  (dirname(cwd) === root() ? Projects.find(basename(cwd))?.folder : undefined) ?? cwd;

export const ProjectHome = { folderAgain, folderFor, shownFor };
