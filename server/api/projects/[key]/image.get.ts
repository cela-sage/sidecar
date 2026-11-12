import { isFileAsync } from "~~/lib/files";
import { Media } from "~~/server/utils/media";
import { Projects } from "~~/server/utils/projects";

export default defineEventHandler(async (event): Promise<unknown> => {
  const key = getRouterParam(event, "key") ?? "";
  const file = Projects.list().find((one) => one.key === key)?.image;
  if (!file || !(await isFileAsync(file)))
    throw createError({ statusCode: 404, statusMessage: `no image for project '${key}'` });
  return Media.send(event, { file, name: file });
});
