import { isFileAsync } from "~~/lib/file";
import { Media } from "~~/server/utils/artifact/media";
import { Uploads } from "~~/server/utils/attachment/upload";

export default defineEventHandler(async (event): Promise<unknown> => {
  const slug = getRouterParam(event, "slug") ?? "";
  const name = getRouterParam(event, "name") ?? "";
  const file = Uploads.pathOf({ name, slug });
  if (!file || !(await isFileAsync(file)))
    throw createError({ statusCode: 404, statusMessage: `no upload '${slug}/${name}'` });
  return Media.send(event, { file, name });
});
