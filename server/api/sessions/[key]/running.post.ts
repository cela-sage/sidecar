import { TurnBus } from "~~/server/utils/conversation/turn/bus";
import { isKey } from "~~/server/utils/conversation/list/paths";

export default defineEventHandler(async (event): Promise<{ heard: boolean }> => {
  const key = getRouterParam(event, "key") || "";
  const edge = TurnBus.Edge.safeParse(await readBody(event));
  if (!isKey(key) || !edge.success) return { heard: false };
  TurnBus.edge(key, edge.data);
  return { heard: true };
});
