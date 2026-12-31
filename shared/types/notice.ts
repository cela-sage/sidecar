import z from "zod";
import type { Ask } from "./asks.ts";
import type { RemovedMember } from "./channel.ts";
import type { ChannelRaised } from "./events.ts";
import { Place } from "./place.ts";
import type { Answer } from "./question.ts";

export interface NoticeRaise extends ChannelRaised {
  at: string;
  finished?: true;
  options?: Answer[];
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

export const MacNotice = z.object({
  id: z.string().min(1),
  title: z.string(),
  body: z.string(),
  place: Place.optional(),
});
export type MacNotice = z.infer<typeof MacNotice>;

export const MacLine = z.union([MacNotice, z.object({ clear: z.string().min(1) })]);
export type MacLine = z.infer<typeof MacLine>;
