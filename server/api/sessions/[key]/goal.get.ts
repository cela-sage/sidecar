import { Goal } from "~~/server/utils/conversation/turn/goal";

export default defineEventHandler(async (event): Promise<{ condition?: string }> => {
  const condition = await Goal.of(getRouterParam(event, "key") || "");
  return condition ? { condition } : {};
});
