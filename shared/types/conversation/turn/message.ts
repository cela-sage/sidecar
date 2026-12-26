import z from "zod";

const INVISIBLE = /(?![\n\t])[\p{Cc}\p{Cf}]/u;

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
  z.object({
    kind: z.literal("command"),
    command: z
      .string()
      .trim()
      .min(1)
      .refine((line) => !INVISIBLE.test(line), "the command holds a character nobody can see"),
  }),
  z.object({ kind: z.literal("agent"), key: z.string().min(1) }),
  z.object({ kind: z.literal("colors"), domain: z.string().min(1) }),
  z.object({ kind: z.literal("project-color"), project: z.string().min(1) }),
  z.object({ kind: z.literal("faces"), agent: z.string().min(1) }),
  z.object({ kind: z.literal("link"), url: z.url({ protocol: /^https?$/ }), title: z.string().optional() }),
]);
export type MessageAttachment = z.infer<typeof MessageAttachment>;

const Line = z.string().trim().min(1);

/** What names a card, so a press on it is known for what was asked. */
export const CardId = z.string().regex(/^[a-z0-9]{4,8}$/);

/** A question whose answer is one of a few, which the user presses. It has no words of its own where the answers say it. */
export const MessageAsk = z.object({
  id: CardId.optional(),
  question: Line.optional(),
  choices: z.array(Line).min(2).max(5),
});
export type MessageAsk = z.infer<typeof MessageAsk>;

/** What Sidecar made of a message, with what the agent has to change where it took nothing of it. */
export interface MessageTaken {
  refused?: string;
}

/** What an agent sends the user on purpose, apart from the words it works with. */
export interface AgentMessage {
  text: string;
  attached: MessageAttachment[];
}
