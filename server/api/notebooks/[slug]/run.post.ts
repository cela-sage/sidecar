import z from "zod";
import { Param, route } from "~~/server/utils/route";
import { Notebooks } from "~~/server/utils/notebook";

const Body = z.object({ cells: z.array(z.string()).optional() });

export default route({ slug: Param, body: Body }, async ({ slug, body: { cells } }): Promise<void> => {
  await Notebooks.runs.run(await Notebooks.pathOf(slug), cells);
});
