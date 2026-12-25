import z from "zod";

export const MessageAttachment = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("file"), path: z.string().min(1) }),
  z.object({
    kind: z.literal("thread"),
    channel: z
      .string()
      .min(1)
      .transform((slug) => slug.replace(/^#\s*/, "")),
    post: z.string().min(1),
  }),
  z.object({ kind: z.literal("ticket"), id: z.string().min(1) }),
  z.object({ kind: z.literal("agent"), key: z.string().min(1) }),
  z.object({ kind: z.literal("colors"), domain: z.string().min(1) }),
  z.object({ kind: z.literal("faces"), agent: z.string().min(1) }),
  z.object({ kind: z.literal("link"), url: z.url({ protocol: /^https?$/ }), title: z.string().optional() }),
]);
export type MessageAttachment = z.infer<typeof MessageAttachment>;

/** What Sidecar made of a message, with what the agent has to change where it took nothing of it. */
export interface MessageTaken {
  refused?: string;
}

/** What an agent sends the user on purpose, apart from the words it works with. */
export interface AgentMessage {
  text: string;
  attached: MessageAttachment[];
}
