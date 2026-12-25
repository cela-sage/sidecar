import type { ChatReacting, ChatReactions } from "~~/shared/types/reaction";
import { request, route } from "./request.ts";

export const reaction = {
  book: (key: string): Promise<ChatReactions> => request(route`/api/sessions/${key}/reactions`),
  send: (key: string, body: ChatReacting): Promise<ChatReactions> =>
    request(route`/api/sessions/${key}/reactions`, { body, method: "POST" }),
};
