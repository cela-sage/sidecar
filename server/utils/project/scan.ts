import { readdirSync, statSync } from "node:fs";
import { basename, join } from "node:path";
import z from "zod";
import { isDir } from "../../../lib/file.ts";
import type { FolderScan, ProjectRef } from "../../../shared/types/project.ts";
import type { Project } from "../../../shared/types/workstream/state.ts";
import { ProjectFolders } from "../../../shared/utils/project/folders.ts";
import { ProjectEdit } from "./edit.ts";
import { Projects } from "./index.ts";

const Asked = z.object({ paths: z.array(ProjectEdit.Path).max(64), project: z.string().optional() });

type Asked = z.infer<typeof Asked>;

const refOf = ({ key, name }: Project): ProjectRef => ({ key, name });

const namesIn = (folder: string): string[] => readdirSync(folder).map((name) => name.toLowerCase());

const scanOf = (path: string, others: Project[]): FolderScan => {
  const exact = others.find((one) => one.folders.includes(path));
  const holder = exact ? undefined : ProjectFolders.holding(others, path);
  const base = {
    path,
    name: basename(path),
    ...(exact ? { heldBy: refOf(exact) } : {}),
    ...(holder ? { inside: refOf(holder) } : {}),
  };
  if (!isDir(path)) return { ...base, exists: false, isGit: false, hasClaude: false, hasReadme: false };
  const names = namesIn(path);
  return {
    ...base,
    exists: true,
    isGit: !!statSync(join(path, ".git"), { throwIfNoEntry: false }),
    hasClaude: names.includes("claude.md"),
    hasReadme: names.some((name) => name === "readme" || name.startsWith("readme.")),
  };
};

const of = ({ paths, project }: Asked): FolderScan[] => {
  const others = Projects.list().filter((one) => one.key !== project);
  return paths.map((path) => scanOf(path, others));
};

export const ProjectScan = { Asked, of };
