import z from "zod";
import type { Ask } from "./asks.ts";
import type { RemovedMember } from "./channel.ts";
import type { ChannelRaised } from "./events.ts";
import { Place } from "./place.ts";

export interface NoticeRaise extends ChannelRaised {
  at: string;
  finished?: true;
  options?: string[];
  /** Who raised it as the channel knows them, so a card still names an agent whose conversation is gone. */
  speaker?: Omit<RemovedMember, "key">;
}

export interface NoticeFinished {
  slug: string;
  title: string;
  from?: string;
  at: string;
}

export interface NoticeFeed {
  asks: Ask[];
}

/** A Mac notification, in the server's words. */
export const MacNotice = z.object({
  id: z.string().min(1),
  title: z.string(),
  body: z.string(),
  /** Where its click goes. */
  place: Place.optional(),
});
export type MacNotice = z.infer<typeof MacNotice>;

export interface MacNotices {
  isOn: boolean;
}
