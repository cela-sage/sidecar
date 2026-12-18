import { Canvas } from "~~/server/utils/canvas";
import type { CanvasIndex } from "~~/shared/types/canvas";

export default defineEventHandler(async (event): Promise<CanvasIndex> => {
  const { index } = await Canvas.source(getRouterParam(event, "slug") ?? "");
  return index;
});
