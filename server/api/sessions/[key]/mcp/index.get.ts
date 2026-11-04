import { Mcp } from "~~/server/utils/sessions/mcp";
import type { McpList } from "~~/shared/types/mcp";

export default defineEventHandler((event): Promise<McpList> => Mcp.list(getRouterParam(event, "key") || ""));
