import type { Project } from "../../types/workstream/state.ts";

const isWithin = (path: string, folder: string): boolean => path === folder || path.startsWith(`${folder}/`);

export interface FolderMove {
  from: string;
  to: string;
}

/** Where `path` is once the folder it is in moved, or `path` itself when it is somewhere else. */
const moved = (path: string, { from, to }: FolderMove): string =>
  isWithin(path, from) ? `${to}${path.slice(from.length)}` : path;

const depthIn = ({ folders }: Project, path: string): number =>
  Math.max(0, ...folders.filter((one) => isWithin(path, one)).map((one) => one.length));

// Projects nest, one holding a tree and another a folder inside it, so the deepest folder says whose a path is.
const holding = (projects: Project[], path: string): Project | undefined =>
  projects.filter((one) => depthIn(one, path)).toSorted((a, b) => depthIn(b, path) - depthIn(a, path))[0];

const isApart = (path: string, folder: string): boolean => !isWithin(path, folder) && !isWithin(folder, path);

/** The project's folders that a conversation in `path` does not reach from there. */
const beside = ({ folders }: Project, path: string): string[] => folders.filter((one) => isApart(path, one));

/** The project's folder that `path` is in or around, such as the one a repository holds. */
const near = ({ folders }: Project, path: string): string | undefined => folders.find((one) => !isApart(path, one));

export const ProjectFolders = { beside, holding, isWithin, moved, near };
