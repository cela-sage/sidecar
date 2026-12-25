import z from "zod";
import { MarkdownSource } from "~~/server/utils/edit/source";
import { Param, route } from "~~/server/utils/route";
import { TaskRoute } from "~~/server/utils/workstream/route";
import type { FileSave } from "~~/shared/types/file";

const Body = z.object({ base: z.string().min(1), text: z.string() });

export default route({ slug: Param, body: Body }, async ({ slug, body }): Promise<FileSave> => {
  const source = await MarkdownSource.markdown(slug);
  const saved = await MarkdownSource.save({ ...body, path: source.path });
  if (saved.saved) TaskRoute.edited(source, body.text);
  return saved;
});
