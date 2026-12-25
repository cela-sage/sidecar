import z from "zod";
import { Markdown } from "~~/server/utils/markdown";
import { route } from "~~/server/utils/route";
import type { DrawnDiagram } from "~~/shared/types/diagram";

const Body = z.object({ text: z.string() });

export default route({ body: Body }, async ({ body: { text } }): Promise<DrawnDiagram> => {
  const diagram = await Markdown.diagram(text);
  if (!diagram) throw createError({ statusCode: 422, statusMessage: "this fence does not draw" });
  return diagram;
});
