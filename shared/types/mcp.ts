export type McpState = "failed" | "auth" | "on" | "notin" | "off";

export interface McpServer {
  name: string;
  target: string;
  state: McpState;
  reason?: string;
}

export type McpList = { state: "read"; servers: McpServer[] } | { state: "offline" } | { state: "older" };

export type McpAct = "reconnect" | "disable" | "enable" | "login";

export interface McpDone {
  url?: string;
  deny?: string;
}
