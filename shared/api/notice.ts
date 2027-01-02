import type { AskReply } from "../types/asks.ts";
import type { NoticeFeed, NoticeReply, NoticeTaken, NoticeWay } from "../types/notice.ts";
import { request, route } from "./request.ts";

export const notice = {
  answer: (id: string, body: AskReply): Promise<unknown> =>
    request(route`/api/asks/${id}/answer`, { body, keepalive: true, method: "POST" }),
  asks: async (): Promise<NoticeFeed["asks"]> => (await request<NoticeFeed>("/api/notices")).asks,
  reply: (id: string, body: NoticeReply): Promise<NoticeTaken> =>
    request(route`/api/notices/${id}/reply`, { body, method: "POST" }),
  setWay: (way: NoticeWay): Promise<void> => request("/api/notices/way", { body: { way }, method: "PUT" }),
  way: async (): Promise<NoticeWay> => (await request<{ way: NoticeWay }>("/api/notices/way")).way,
};
