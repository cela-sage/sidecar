import { Follows } from "~~/server/utils/conversation/list/follow";
import { Param, route } from "~~/server/utils/route";

// The mod calls this from its session end hook, so it answers at once and the move runs after the switch.
export default route({ key: Param }, ({ key }): { held: true } => {
  void Follows.report(key).catch((error: unknown) => console.error(`[clear] ${key} kept its old key`, error));
  return { held: true };
});
