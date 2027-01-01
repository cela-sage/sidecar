import { basename } from "node:path";
import z from "zod";
import { isDir } from "../../../../lib/file.ts";
import { FolderTrust } from "../../../../lib/project/trust.ts";
import type { FolderScan, ProjectRef } from "../../../../shared/types/project.ts";
import type { Project } from "../../../../shared/types/workstream/state.ts";
import { ProjectEdit } from "../edit.ts";
import { Projects } from "../index.ts";

const Asked = z.object({ paths: z.array(ProjectEdit.Path).max(64), project: z.string().optional() });

type Asked = z.infer<typeof Asked>;

const refOf = ({ key, name }: Project): ProjectRef => ({ key, name });

const of = async ({ paths, project }: Asked): Promise<FolderScan[]> => {
  const others = Projects.list().filter((one) => one.key !== project);
  const shut = new Set(await FolderTrust.shutOf(paths));
  return paths.map((path) => {
    const holder = others.find((one) => one.folders.includes(path));
    return {
      path,
      name: basename(path),
      exists: isDir(path),
      ...(holder ? { heldBy: refOf(holder) } : {}),
      ...(shut.has(path) ? { isShut: true } : {}),
    };
  });
};

export const ProjectScan = { Asked, of };
