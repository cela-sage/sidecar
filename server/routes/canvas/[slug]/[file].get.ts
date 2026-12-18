import { Canvas } from "~~/server/utils/canvas";
import { Media } from "~~/server/utils/artifact/media";

// Outside /api, because the sandboxed board asks for its own pictures and stylesheets as a cross-site page, which the API refuses.
export default defineEventHandler(async (event): Promise<unknown> => {
  const { path } = await Canvas.source(getRouterParam(event, "slug") ?? "");
  const file = Canvas.fileOf(path, getRouterParam(event, "file") ?? "");
  return Media.send(event, { file, name: file });
});
