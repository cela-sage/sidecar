import z from "zod";

const ChatLanding = z.object({ turn: z.string().min(1), card: z.int().nonnegative().optional() });
export type ChatLanding = z.infer<typeof ChatLanding>;

/** A conversation opens at the message or card `at` names, or with the waiting card of `ask` open. */
export const Place = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("conversation"),
    key: z.string().min(1),
    at: ChatLanding.optional(),
    ask: z.string().min(1).optional(),
  }),
  z.object({
    kind: z.literal("channel"),
    slug: z.string().min(1),
    thread: z.string().optional(),
    post: z.string().optional(),
  }),
  z.object({ kind: z.literal("board"), project: z.string().min(1) }),
  z.object({ kind: z.literal("coming"), project: z.string().min(1) }),
  z.object({ kind: z.literal("code"), project: z.string().min(1) }),
  z.object({ kind: z.literal("ticket"), slug: z.string().min(1) }),
]);
export type Place = z.infer<typeof Place>;
