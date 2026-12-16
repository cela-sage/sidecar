import { Media } from "~~/server/utils/artifact/media";
import { ProjectEdit } from "~~/server/utils/project/edit";
import { Projects } from "~~/server/utils/project";

export default defineEventHandler(async (event): Promise<unknown> => {
  const key = getRouterParam(event, "key") ?? "";
  const file = Projects.list().find((one) => one.key === key)?.image;
  if (!file || !ProjectEdit.isPicture(file))
    throw createError({ statusCode: 404, statusMessage: `no image for project '${key}'` });
  return Media.send(event, { file, name: file });
});
