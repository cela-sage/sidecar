import z from "zod";
import { AnswerList } from "../../question.ts";

const INVISIBLE = /(?![\n\t])[\p{Cc}\p{Cf}]/u;

/** A command the user reads before they press Run, so nothing in it may hide. */
export const CommandLine = z
  .string()
  .trim()
  .min(1)
  .refine((line) => !INVISIBLE.test(line), "the command holds a character nobody can see");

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
  z.object({ kind: z.literal("command"), command: CommandLine }),
  z.object({ kind: z.literal("agent"), key: z.string().min(1) }),
  z.object({ kind: z.literal("code"), path: z.string().min(1), code: z.string().regex(/\S/, "it holds no lines") }),
  z.object({ kind: z.literal("colors"), domain: z.string().min(1) }),
  z.object({ kind: z.literal("project-color"), project: z.string().min(1) }),
  z.object({ kind: z.literal("faces"), agent: z.string().min(1) }),
  z.object({ kind: z.literal("coming"), ids: z.array(z.string().min(1)).min(1) }),
  z.object({ kind: z.literal("link"), url: z.url({ protocol: /^https?$/ }), title: z.string().optional() }),
]);
export type MessageAttachment = z.infer<typeof MessageAttachment>;

const Line = z.string().trim().min(1);

/** A kind of question, which stands in the card's tag, so nothing in it may close one. */
export const QuestionKind = Line.max(40).regex(/^[^"{}\n]+$/, "A kind is two or three plain words");

export const CardId = z.string().regex(/^[a-z0-9]{4,8}$/);

export const MessageAsk = z.object({
  id: CardId.optional(),
  question: Line.optional(),
  ideas: z.boolean().optional(),
  about: QuestionKind.optional(),
  link: z.array(CardId).optional(),
  choices: AnswerList.min(2).max(5),
});
export type MessageAsk = z.infer<typeof MessageAsk>;

/** `told` is what the agent hears once its message went, such as the id of what it asked. */
export interface MessageTaken {
  refused?: string;
  told?: string;
}

export interface AgentMessage {
  text: string;
  attached: MessageAttachment[];
}
