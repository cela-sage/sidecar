import { homedir } from "node:os";
import z from "zod";
import type { FeedbackDone } from "../../../../shared/types/conversation/feedback.ts";
import { Control } from "../../claude/control.ts";

const ANSWER_MS = 60_000;
const NO_ANSWER = "Claude Code did not answer";

const Answer = z.object({
  // external contract: the engine sends null for a report that went nowhere
  feedback_id: z.string().nullish(),
  unavailable_reason: z.string().nullish(),
  failure_reason: z.string().nullish(),
});
type Answer = z.infer<typeof Answer>;

const send = async (description: string): Promise<FeedbackDone> => {
  const request = { subtype: "submit_feedback", description };
  const answer = await Control.ask({ request, shape: Answer, cwd: homedir(), timeoutMs: ANSWER_MS }).catch(
    (error: Error): Answer => ({ failure_reason: error.message }),
  );
  if (answer.feedback_id) return { id: answer.feedback_id };
  return { deny: answer.unavailable_reason ?? answer.failure_reason ?? NO_ANSWER };
};

export const Feedback = { send };
