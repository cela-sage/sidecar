import { isKey } from "~~/server/utils/conversation/list/paths";
import { CompactionRules } from "~~/server/utils/team/compaction-rule";
import { UsageStore } from "~~/server/utils/usage/store";
import type { CompactionRule } from "~~/shared/types/usage";

export default defineEventHandler(async (event): Promise<CompactionRule & { heard: boolean }> => {
  const key = getRouterParam(event, "key") || "";
  const usage = UsageStore.Post.safeParse(await readBody(event));
  if (!isKey(key) || !usage.success) return { heard: false };
  UsageStore.answer(key, usage.data);
  return { heard: true, ...CompactionRules.of(key) };
});
