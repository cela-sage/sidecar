import { isAbsolute } from "node:path";
import z from "zod";
import { OwnPage } from "~~/server/utils/artifact/own-page";
import { DockTabs } from "~~/server/utils/dock";
import type { DockTab } from "~~/shared/types/dock";

const Body = z.object({
  project: z.string().min(1),
  folder: z.string().refine(isAbsolute, "an absolute folder").optional(),
  cols: z.number().int().min(2).max(500),
  rows: z.number().int().min(2).max(300),
});

export default defineEventHandler(async (event): Promise<DockTab> => {
  OwnPage.demand(event);
  const body = await readValidatedBody(event, (raw) => Body.parse(raw));
  return DockTabs.shell(body);
});
