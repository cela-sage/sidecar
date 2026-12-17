import { Background } from "~~/server/utils/conversation/process/background";

export default defineEventHandler(async (event): Promise<void> => {
  const { tasks } = await readBody<{ tasks?: unknown }>(event);
  Background.heard(getRouterParam(event, "key") || "", tasks);
});
