import { route, SessionKey } from "~~/server/utils/route";
import { Seats } from "~~/server/utils/team/seats";
import { UsageStore } from "~~/server/utils/usage/store";
import type { CompactionRule } from "~~/shared/types/usage";
import { filled } from "~~/shared/utils/filled";

export default route({ key: SessionKey, body: UsageStore.Post }, ({ key, body }): CompactionRule => {
  UsageStore.answer(key, body);
  return filled({ line: Seats.lineOf(key) });
});
