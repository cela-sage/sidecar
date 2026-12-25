import z from "zod";
import { isKey } from "~~/server/utils/conversation/list/paths";
import { Worked } from "~~/server/utils/conversation/turn/work";
import { Seats } from "~~/server/utils/team/seats";
import { UsageStore } from "~~/server/utils/usage/store";
import type { SessionUsage } from "~~/shared/types/usage";

const Query = z.object({ breakdown: z.literal("1").optional() });

export default defineEventHandler(async (event): Promise<{ usage?: SessionUsage }> => {
  const key = getRouterParam(event, "key") || "";
  const { breakdown } = await getValidatedQuery(event, (raw) => Query.parse(raw));
  if (!isKey(key)) return {};
  if (breakdown) UsageStore.askBreakdown(key);
  const usage = UsageStore.held(key);
  const line = Seats.lineOf(key);
  const usd = Worked.totalOf(key);
  return { usage: usage && { ...usage, ...(line ? { line } : {}), ...(usd ? { usd } : {}) } };
});
