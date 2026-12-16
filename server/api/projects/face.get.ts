import z from "zod";
import { Media } from "~~/server/utils/artifact/media";
import { ProjectEdit } from "~~/server/utils/project/edit";

const Query = z.object({ path: ProjectEdit.Path });

export default defineEventHandler(async (event): Promise<unknown> => {
  const { path } = await getValidatedQuery(event, (raw) => Query.parse(raw));
  if (!ProjectEdit.isPicture(path)) throw createError({ statusCode: 404, statusMessage: "not an image file" });
  return Media.send(event, { file: path, name: path });
});
