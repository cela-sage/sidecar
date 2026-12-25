import { isAbsolute } from "node:path";
import z from "zod";
import { DockTabs } from "~~/server/utils/dock";
import { ownRoute } from "~~/server/utils/route";
import { DockSize, type DockTab } from "~~/shared/types/dock";

const Body = DockSize.extend({
  project: z.string().min(1),
  folder: z.string().refine(isAbsolute, "an absolute folder").optional(),
});

export default ownRoute({ body: Body }, ({ body }): DockTab => DockTabs.shell(body));
