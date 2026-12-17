import { HouseRule } from "~~/server/utils/rule/house";
import { isKey } from "~~/server/utils/conversation/list/paths";
import { SeatFiles } from "~~/server/utils/team/seat-file";

// The route keeps its name so a session already running an older mod still takes the house rule on its next start.
export default defineEventHandler((event): { text?: string } => {
  const key = getRouterParam(event, "key") || "";
  if (!isKey(key)) return {};
  const text = [SeatFiles.passOn(key), HouseRule.passOn(key)].filter(Boolean).join("\n\n");
  return text ? { text } : {};
});
