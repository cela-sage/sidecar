import { basename } from "node:path";
import z from "zod";
import { isDir } from "../../../../lib/file.ts";
import type { FolderScan, ProjectRef } from "../../../../shared/types/project.ts";
import type { Project } from "../../../../shared/types/workstream/state.ts";
import { ProjectEdit } from "../edit.ts";
import { Projects } from "../index.ts";

const Asked = z.object({ paths: z.array(ProjectEdit.Path).max(64), project: z.string().optional() });

type Asked = z.infer<typeof Asked>;

const refOf = ({ key, name }: Project): ProjectRef => ({ key, name });

const scanOf = (path: string, others: Project[]): FolderScan => {
  const holder = others.find((one) => one.folders.includes(path));
  return { path, name: basename(path), exists: isDir(path), ...(holder ? { heldBy: refOf(holder) } : {}) };
};

const of = ({ paths, project }: Asked): FolderScan[] => {
  const others = Projects.list().filter((one) => one.key !== project);
  return paths.map((path) => scanOf(path, others));
};

export const ProjectScan = { Asked, of };
