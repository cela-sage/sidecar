import z from "zod";
import { Json } from "~~/lib/json";
import { MessageAttachment } from "../../../../shared/types/conversation/turn/message.ts";
import { StoppedCause } from "../../../../shared/types/conversation/stopped.ts";

const Kind = z.enum([
  "thinking",
  "narration",
  "answer",
  "message",
  "acting",
  "note",
  "lead",
  "summary",
  "command",
  "printed",
  "shell-input",
  "shell-ran",
  "shell-output",
  "drop",
  "fault",
  "done",
  "stop",
  "end",
]);

const Call = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("read"), path: z.string(), from: z.number().optional(), to: z.number().optional() }),
  z.object({ kind: z.literal("edit"), path: z.string() }),
  z.object({ kind: z.literal("run"), command: z.string() }),
]);

const Diff = z.object({
  add: z.number(),
  del: z.number(),
  hunks: z.array(z.object({ oldStart: z.number(), newStart: z.number(), lines: z.array(z.string()) })),
  isClipped: z.literal(true).optional(),
});

// A field the client cannot read drops alone, so a newer server never costs the whole turn.
const Turn = z.object({
  at: z.number(),
  role: z.enum(["assistant", "user", "system"]),
  text: z.string(),
  id: z.string().min(1).optional().catch(undefined),
  row: z.string().min(1).optional().catch(undefined),
  kind: Kind.optional().catch(undefined),
  tool: z.string().min(1).optional().catch(undefined),
  arg: z.string().min(1).optional().catch(undefined),
  call: Call.optional().catch(undefined),
  ref: z.string().min(1).optional().catch(undefined),
  bg: z.literal(true).optional().catch(undefined),
  queued: z.literal(true).optional().catch(undefined),
  joined: z.literal(true).optional().catch(undefined),
  isAfter: z.literal(true).optional().catch(undefined),
  out: z.string().optional().catch(undefined),
  diff: Diff.optional().catch(undefined),
  attached: z.array(MessageAttachment).optional().catch(undefined),
  failed: z.literal(true).optional().catch(undefined),
  via: z.enum(["terminal", "channel"]).optional().catch(undefined),
  picked: z
    .array(
      z.object({
        label: z.string().optional(),
        path: z.string().optional(),
        picture: z.string().optional(),
        tag: z.string(),
        text: z.string().optional(),
      }),
    )
    .optional()
    .catch(undefined),
  model: z.string().min(1).optional().catch(undefined),
  effort: z.string().min(1).optional().catch(undefined),
  mode: z.string().min(1).optional().catch(undefined),
  sizes: z.object({ before: z.number(), after: z.number() }).optional().catch(undefined),
  fault: z
    .object({ cause: z.enum(StoppedCause), words: z.string() })
    .optional()
    .catch(undefined),
  shell: z
    .object({
      stderr: z.string().optional().catch(undefined),
      exit: z.number().optional().catch(undefined),
      saved: z.object({ path: z.string(), size: z.string() }).optional().catch(undefined),
      ms: z.number().optional().catch(undefined),
      isQuiet: z.boolean().optional().catch(undefined),
      startedAt: z.number().optional().catch(undefined),
    })
    .optional()
    .catch(undefined),
});

export interface ConversationTurn extends z.infer<typeof Turn> {
  /** When its first word came, on words the chat saw being written. */
  begunAt?: number;
  /** Its words still grow. */
  isWriting?: true;
}

export const asTurn = (value: unknown): ConversationTurn | undefined => {
  return Turn.safeParse(value).data;
};

/** The turns of one message off the live stream. */
export const turnsIn = (raw: string): ConversationTurn[] =>
  (Json.parse(z.array(z.unknown()), raw) ?? []).flatMap((one) => asTurn(one) ?? []);
