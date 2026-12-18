import { Canvas } from "~~/server/utils/canvas";
import { Media } from "~~/server/utils/artifact/media";

export default defineEventHandler(async (event): Promise<unknown> => {
  const { path } = await Canvas.source(getRouterParam(event, "slug") ?? "");
  const file = Canvas.fileOf(path, getRouterParam(event, "file") ?? "");
  return Media.send(event, { file, name: file });
});
