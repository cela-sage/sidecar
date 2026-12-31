import z from "zod";

export const Place = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("conversation"), key: z.string().min(1) }),
  z.object({ kind: z.literal("channel"), slug: z.string().min(1), thread: z.string().optional() }),
  z.object({ kind: z.literal("board"), project: z.string().min(1) }),
  z.object({ kind: z.literal("coming"), project: z.string().min(1) }),
  z.object({ kind: z.literal("ticket"), slug: z.string().min(1) }),
]);
export type Place = z.infer<typeof Place>;
