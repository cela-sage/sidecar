import z from "zod";
import { Mcp } from "~~/server/utils/conversation/config/mcp";
import { Param, ownRoute } from "~~/server/utils/route";
import type { McpDone } from "~~/shared/types/conversation/mcp";

const Body = z.object({
  act: z.enum(["reconnect", "disable", "enable", "login"]),
  server: z.string().min(1),
});

export default ownRoute({ key: Param, body: Body }, ({ key, body }): Promise<McpDone> => Mcp.change({ key, ...body }));
