import { Canvas } from "~~/server/utils/canvas";
import { CanvasPatch, type CanvasIndex } from "~~/shared/types/canvas";

export default defineEventHandler(async (event): Promise<CanvasIndex> => {
  const patch = await readValidatedBody(event, (raw) => CanvasPatch.parse(raw));
  return Canvas.change({ patch, slug: getRouterParam(event, "slug") ?? "" });
});
