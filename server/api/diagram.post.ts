import z from "zod";
import { Markdown } from "~~/server/utils/markdown";
import type { DrawnDiagram } from "~~/shared/types/diagram";

const Body = z.object({ text: z.string() });

export default defineEventHandler(async (event): Promise<DrawnDiagram> => {
  const { text } = await readValidatedBody(event, (raw) => Body.parse(raw));
  const diagram = await Markdown.diagram(text);
  if (!diagram) throw createError({ statusCode: 422, statusMessage: "this fence does not draw" });
  return diagram;
});
