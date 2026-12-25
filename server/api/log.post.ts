import z from "zod";
import { OwnPage } from "~~/server/utils/artifact/own-page";
import { WindowLog } from "~~/server/utils/log";
import { WindowEntry } from "~~/shared/types/log";

const MOST = 200;
const Body = z.array(WindowEntry.optional().catch(undefined)).max(MOST);

export default defineEventHandler(async (event): Promise<{ kept: boolean }> => {
  OwnPage.demand(event);
  const told = Body.safeParse(await readBody(event));
  if (!told.success) return { kept: false };
  WindowLog.tell(told.data.filter((one) => !!one));
  return { kept: true };
});
