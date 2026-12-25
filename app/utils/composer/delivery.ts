import type { Delivery, DeliveryRefusal } from "~~/shared/types/conversation/status";

type Unanswered = "no-answer";

const FAILED: Record<DeliveryRefusal | Unanswered, string> = {
  "no-answer": "Sidecar did not answer, so your message did not go. Try again in a moment.",
  "no-live-session": "This conversation isn't running and didn't wake, so it never got the message.",
  "no-claude-code": `${CLAUDE_GONE}, so this conversation can't wake up and never got the message.`,
  "refused-by-inbox": "The conversation refused the message, try again in a moment.",
  "dropped-as-repeat":
    "Claude Code dropped it as a repeat of your last message, so change the words and send it again.",
  "mod-not-ready": "This conversation hasn't finished starting, so it never got the message. Try again in a moment.",
};

const isAnswered = (error: unknown): boolean => error instanceof Error && "response" in error && !!error.response;

/** Why what was sent never reached its conversation, or nothing once it did. */
const failure = async (asked: Promise<Delivery>): Promise<string | undefined> => {
  const reply = await asked.catch((error: unknown) => ({
    delivered: false as const,
    reason: isAnswered(error) ? ("refused-by-inbox" as const) : ("no-answer" as const),
  }));
  return reply.delivered ? undefined : FAILED[reply.reason];
};

export const Deliveries = { failure };
