import type { SessionCommand } from "~~/shared/types/command";
import type { HookList } from "~~/shared/types/conversation/hooks";
import type { McpAct, McpDone, McpList } from "~~/shared/types/conversation/mcp";
import type { PluginAct, PluginAdds, PluginDone, PluginList } from "~~/shared/types/conversation/plugin";
import type { Delivery } from "~~/shared/types/conversation/status";
import { request, route } from "./request.ts";

export interface PluginChange {
  act: PluginAct;
  id: string;
  scope?: string;
}

export const command = {
  actOnMcp: (key: string, body: { act: McpAct; server: string }): Promise<McpDone> =>
    request(route`/api/sessions/${key}/mcp`, { body, method: "POST" }),
  actOnPlugin: (key: string, body: PluginChange): Promise<PluginDone> =>
    request(route`/api/sessions/${key}/plugins`, { body, method: "POST" }),
  hooks: (key: string): Promise<HookList> => request(route`/api/sessions/${key}/hooks`),
  list: (key: string): Promise<SessionCommand[]> => request(route`/api/sessions/${key}/commands`),
  mcp: (key: string): Promise<McpList> => request(route`/api/sessions/${key}/mcp`),
  pluginAdds: (key: string, id: string): Promise<PluginAdds[]> =>
    request(route`/api/sessions/${key}/plugins/details`, { query: { id } }),
  plugins: (key: string): Promise<PluginList> => request(route`/api/sessions/${key}/plugins`),
  run: (key: string, body: { args: string; name: string }): Promise<Delivery> =>
    request(route`/api/sessions/${key}/command`, { body, method: "POST" }),
  used: (name: string): Promise<void> => request("/api/commands/used", { body: { name }, method: "POST" }),
};
