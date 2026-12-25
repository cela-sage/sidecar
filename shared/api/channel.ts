import type { Channel, ChannelPost, Guested } from "../types/channel.ts";
import type { ChannelSummary } from "../types/events.ts";
import { request, route } from "./request.ts";

export interface ChannelReacting {
  emoji: string;
  post: string;
  remove?: boolean;
}

export const channel = {
  all: (): Promise<Record<string, ChannelSummary>> => request("/api/channels"),
  invite: (slug: string, key: string): Promise<Guested> =>
    request(route`/api/tasks/${slug}/invite`, { body: { key }, method: "POST" }),
  react: (slug: string, body: ChannelReacting): Promise<void> =>
    request(route`/api/tasks/${slug}/react`, { body, method: "POST" }),
  read: (slug: string): Promise<Channel> => request(route`/api/tasks/${slug}/channel`),
  send: (slug: string, body: { text: string; thread?: string }): Promise<ChannelPost> =>
    request(route`/api/tasks/${slug}/channel`, { body, method: "POST" }),
  uninvite: (slug: string, key: string): Promise<Guested> =>
    request(route`/api/tasks/${slug}/uninvite`, { body: { key }, method: "POST" }),
};
