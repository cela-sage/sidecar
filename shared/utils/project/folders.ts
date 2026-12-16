import type { Project } from "../../types/workstream/state.ts";

const isWithin = (path: string, folder: string): boolean => path === folder || path.startsWith(`${folder}/`);

const depthIn = ({ folders }: Project, path: string): number =>
  Math.max(0, ...folders.filter((one) => isWithin(path, one)).map((one) => one.length));

// Projects nest, one holding a tree and another a folder inside it, so the deepest folder says whose a path is.
const holding = (projects: Project[], path: string): Project | undefined =>
  projects.filter((one) => depthIn(one, path)).toSorted((a, b) => depthIn(b, path) - depthIn(a, path))[0];

export const ProjectFolders = { holding, isWithin };
