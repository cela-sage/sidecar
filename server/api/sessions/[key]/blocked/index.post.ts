import z from "zod";
import { Blocked } from "~~/server/utils/permission/blocked";
import { Param, route } from "~~/server/utils/route";

const Body = z.object({
  tool: z.string().optional(),
  what: z.string(),
  command: z.string().min(1),
  reason: z.string(),
});

export default route({ key: Param, body: Body }, ({ key, body }): void => {
  Blocked.heard({ key, ...body });
});
