import { Notebooks } from "~~/server/utils/notebook";
import { Param, route } from "~~/server/utils/route";

export default route({ slug: Param }, async ({ slug }): Promise<void> =>
  Notebooks.runs.interrupt(await Notebooks.pathOf(slug)),
);
