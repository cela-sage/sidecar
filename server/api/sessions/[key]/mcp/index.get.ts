import { Mcp } from "~~/server/utils/conversation/config/mcp";
import type { McpList } from "~~/shared/types/conversation/mcp";

export default defineEventHandler((event): Promise<McpList> => Mcp.list(getRouterParam(event, "key") || ""));
