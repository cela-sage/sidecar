import z from "zod";
import { isFile } from "~~/lib/files";
import { Media } from "~~/server/utils/media";
import { ProjectEdit } from "~~/server/utils/project-edit";
import { FileKind } from "~~/shared/utils/file-kind";

const Query = z.object({ path: ProjectEdit.Path });

export default defineEventHandler(async (event): Promise<unknown> => {
  const { path } = await getValidatedQuery(event, (raw) => Query.parse(raw));
  if (!isFile(path) || FileKind.of(path) !== "image")
    throw createError({ statusCode: 404, statusMessage: "not an image file" });
  return Media.send(event, { file: path, name: path });
});
