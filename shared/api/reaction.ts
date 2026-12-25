import type { ChatReacting, ChatReactions } from "../types/reaction.ts";
import { TicketKey } from "../utils/ticket/key.ts";
import { request, route } from "./request.ts";

const pathOf = (key: string): string => {
  const slug = TicketKey.slugOf(key);
  return slug ? route`/api/tasks/${slug}/reactions` : route`/api/sessions/${key}/reactions`;
};

export const reaction = {
  book: (key: string): Promise<ChatReactions> => request(pathOf(key)),
  send: (key: string, body: ChatReacting): Promise<ChatReactions> => request(pathOf(key), { body, method: "POST" }),
};
