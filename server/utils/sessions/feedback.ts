import { spawn } from "node:child_process";
import { homedir } from "node:os";
import { createInterface } from "node:readline";
import z from "zod";
import type { FeedbackDone } from "../../../shared/types/feedback.ts";
import { claudeBinary, sessionEnv } from "./jobs.ts";

const ANSWER_MS = 60_000;
const REQUEST_ID = "sidecar-feedback";
const NO_ANSWER = "Claude Code did not answer";

const Answer = z.object({
  type: z.literal("control_response"),
  response: z.object({
    request_id: z.string(),
    error: z.string().optional(),
    response: z
      .object({
        // external contract: the engine sends null for a report that went nowhere
        feedback_id: z.string().nullish(),
        unavailable_reason: z.string().nullish(),
        failure_reason: z.string().nullish(),
      })
      .optional(),
  }),
});

const doneOf = (line: string): FeedbackDone | undefined => {
  let raw: unknown;
  try {
    raw = JSON.parse(line);
  } catch {
    return undefined;
  }
  const parsed = Answer.safeParse(raw);
  if (!parsed.success || parsed.data.response.request_id !== REQUEST_ID) return undefined;
  const { error, response } = parsed.data.response;
  if (response?.feedback_id) return { id: response.feedback_id };
  return { deny: response?.unavailable_reason ?? response?.failure_reason ?? error ?? NO_ANSWER };
};

// A fresh headless process carries no conversation, so the report holds the person's words and no transcript, and safe mode runs none of their hooks.
const send = (text: string): Promise<FeedbackDone> =>
  new Promise((resolve) => {
    const child = spawn(
      claudeBinary(),
      [
        "--safe-mode",
        "-p",
        "--input-format",
        "stream-json",
        "--output-format",
        "stream-json",
        "--verbose",
        "--no-session-persistence",
      ],
      { cwd: homedir(), env: sessionEnv(), stdio: ["pipe", "pipe", "ignore"] },
    );
    const finish = (done: FeedbackDone): void => {
      clearTimeout(timer);
      child.kill();
      resolve(done);
    };
    const timer = setTimeout(() => finish({ deny: NO_ANSWER }), ANSWER_MS);
    child.on("error", (error) => finish({ deny: error.message }));
    child.on("close", () => finish({ deny: NO_ANSWER }));
    // A write to a process that already ended raises EPIPE, which unheard would throw past the route, and its close answers for it.
    child.stdin.on("error", () => undefined);
    createInterface({ input: child.stdout }).on("line", (line) => {
      const done = doneOf(line);
      if (done) finish(done);
    });
    child.stdin.write(
      `${JSON.stringify({
        type: "control_request",
        request_id: REQUEST_ID,
        request: { subtype: "submit_feedback", description: text },
      })}\n`,
    );
  });

export const Feedback = { send };
