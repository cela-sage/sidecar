import z from "zod";
import type { Ask } from "./asks.ts";
import type { RemovedMember } from "./channel.ts";
import type { ChannelRaised } from "./events.ts";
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

export const NoticeWay = z.enum(["off", "system"]);
export type NoticeWay = z.infer<typeof NoticeWay>;

export const NoticeWayPick = z.object({ way: NoticeWay });
export type NoticeWayPick = z.infer<typeof NoticeWayPick>;

/** `face` holds its speaker's picture as a PNG in base64, since only the app knows which of the two the Mac shows. */
export const MacNotice = z.object({
  id: z.string().min(1),
  title: z.string(),
  subtitle: z.string(),
  body: z.string(),
  pile: z.string(),
  face: z.object({ dark: z.string(), light: z.string() }),
  answers: z.array(z.string()),
  takesWords: z.boolean(),
});
export type MacNotice = z.infer<typeof MacNotice>;

export const MacLine = z.object({ clear: z.array(z.string()), show: MacNotice.optional() });
export type MacLine = z.infer<typeof MacLine>;

export const NoticeReply = z.union([
  z.object({ pick: z.int().nonnegative() }),
  z.object({ text: z.string().trim().min(1) }),
]);
export type NoticeReply = z.infer<typeof NoticeReply>;

export interface NoticeTaken {
  isTaken: boolean;
}
