import { Mcp } from "~~/server/utils/conversation/config/mcp";
import { Param, route } from "~~/server/utils/route";
import type { McpList } from "~~/shared/types/conversation/mcp";

export default route({ key: Param }, ({ key }): Promise<McpList> => Mcp.list(key));
