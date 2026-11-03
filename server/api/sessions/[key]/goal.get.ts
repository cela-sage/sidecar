import { Goal } from "~~/server/utils/sessions/goal";

export default defineEventHandler(async (event): Promise<{ condition?: string }> => {
  const condition = await Goal.of(getRouterParam(event, "key") || "");
  return condition ? { condition } : {};
});
