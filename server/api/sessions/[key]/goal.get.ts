import { Goal } from "~~/server/utils/conversation/turn/goal";
import { Param, route } from "~~/server/utils/route";

export default route({ key: Param }, async ({ key }): Promise<{ condition?: string }> => {
  const condition = await Goal.of(key);
  return condition ? { condition } : {};
});
