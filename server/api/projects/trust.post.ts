import z from "zod";
import { ProjectEdit } from "~~/server/utils/project/edit";
import { FolderAsks } from "~~/server/utils/project/folder/trust";
import { ownRoute } from "~~/server/utils/route";

export default ownRoute({ body: z.object({ path: ProjectEdit.Path }) }, ({ body }): Promise<void> =>
  FolderAsks.give(body.path),
);
