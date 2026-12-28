import z from "zod";
import { isKey } from "~~/server/utils/conversation/list/paths";
import { Worked } from "~~/server/utils/conversation/worked/turns";
import { Param, route } from "~~/server/utils/route";
import { Seats } from "~~/server/utils/team/seats";
import { UsageStore } from "~~/server/utils/usage/store";
import type { SessionUsage } from "~~/shared/types/usage";
import { filled } from "~~/shared/utils/filled";

const Query = z.object({ breakdown: z.literal("1").optional() });

export default route({ key: Param, query: Query }, ({ key, query: { breakdown } }): { usage?: SessionUsage } => {
  if (!isKey(key)) return {};
  if (breakdown) UsageStore.askBreakdown(key);
  const usage = UsageStore.held(key);
  const line = Seats.lineOf(key);
  const softLine = Seats.softLineOf(key);
  const usd = Worked.totalOf(key);
  return { usage: usage && { ...usage, ...filled({ line, softLine, usd }) } };
});
