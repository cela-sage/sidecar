import { route, SessionKey } from "~~/server/utils/route";
import { CompactionRules } from "~~/server/utils/team/compaction-rule";
import { UsageStore } from "~~/server/utils/usage/store";
import type { CompactionRule } from "~~/shared/types/usage";

export default route({ key: SessionKey, body: UsageStore.Post }, ({ key, body }): CompactionRule => {
  UsageStore.answer(key, body);
  return CompactionRules.of(key);
});
