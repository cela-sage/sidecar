import { isAbsolute } from "node:path";
import z from "zod";
import { DockTabs } from "~~/server/utils/dock";
import { ownRoute } from "~~/server/utils/route";
import type { DockTab } from "~~/shared/types/dock";
import { TerminalSize } from "~~/shared/types/terminal";

const Body = TerminalSize.extend({
  project: z.string().min(1),
  folder: z.string().refine(isAbsolute, "an absolute folder").optional(),
});

export default ownRoute({ body: Body }, ({ body }): DockTab => DockTabs.shell(body));
