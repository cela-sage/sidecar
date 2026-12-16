import { Follows } from "~~/server/utils/conversation/list/follow";

// The mod calls this from its session end hook, so it answers at once and the move runs after the switch.
export default defineEventHandler((event): { held: true } => {
  const key = getRouterParam(event, "key") || "";
  void Follows.report(key).catch((error: unknown) => console.error(`[clear] ${key} kept its old key`, error));
  return { held: true };
});
