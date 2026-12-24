import { IconDrawing } from "~~/server/utils/icon/draw";
import { TaskRoute } from "~~/server/utils/workstream/route";

// A page that stops listening stops the drawing, which is the only sign that nobody wants it any more.
export default defineEventHandler(async (event): Promise<{ icon: string }> => {
  const asked = await readValidatedBody(event, (raw) => IconDrawing.Asked.parse(raw));
  const stopper = new AbortController();
  event.node.res.on("close", () => stopper.abort());
  return { icon: await IconDrawing.draw(asked, stopper.signal).catch(TaskRoute.refused) };
});
