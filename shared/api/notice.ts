import type { AskReply } from "../types/asks.ts";
import type { ConfigSwitch } from "../types/config.ts";
import type { NoticeFeed } from "../types/notice.ts";
import { request, route } from "./request.ts";

export const notice = {
  answer: (id: string, body: AskReply): Promise<unknown> =>
    request(route`/api/asks/${id}/answer`, { body, keepalive: true, method: "POST" }),
  asks: async (): Promise<NoticeFeed["asks"]> => (await request<NoticeFeed>("/api/notices")).asks,
  mac: (): Promise<ConfigSwitch> => request("/api/notices/mac"),
  setMac: (body: ConfigSwitch): Promise<void> => request("/api/notices/mac", { body, method: "PUT" }),
};
