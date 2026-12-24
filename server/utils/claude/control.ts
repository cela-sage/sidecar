import { spawn } from "node:child_process";
import { tmpdir } from "node:os";
import { createInterface } from "node:readline";
import z from "zod";
import { Host } from "../../../lib/claude.ts";
import { Json } from "../../../lib/json.ts";

const REQUEST_ID = "sidecar";
const NO_ANSWER = "Claude Code did not answer";
const ANSWER_MS = 20_000;
const FLAGS = [
  "--safe-mode",
  "-p",
  "--input-format",
  "stream-json",
  "--output-format",
  "stream-json",
  "--verbose",
  "--no-session-persistence",
];

const Reply = z.object({
  type: z.literal("control_response"),
  response: z.object({
    request_id: z.literal(REQUEST_ID),
    error: z.string().optional(),
    response: z.unknown().optional(),
  }),
});

export interface ControlAsk<T> {
  request: { subtype: string; [field: string]: unknown };
  shape: z.ZodType<T>;
  cwd?: string;
  timeoutMs?: number;
}

// A fresh headless process runs none of the person's hooks and asks no model, and its close answers for a write that hit EPIPE.
const ask = <T>({ request, shape, cwd = tmpdir(), timeoutMs = ANSWER_MS }: ControlAsk<T>): Promise<T> =>
  new Promise((resolve, reject) => {
    const child = spawn(Host.binary(), FLAGS, { cwd, env: Host.env(), stdio: ["pipe", "pipe", "ignore"] });
    const done = (settle: () => void): void => {
      clearTimeout(timer);
      child.kill();
      settle();
    };
    const fail = (reason = NO_ANSWER): void => done(() => reject(new Error(reason)));
    const timer = setTimeout(fail, timeoutMs);
    child.on("error", (error) => fail(error.message));
    child.on("close", () => fail());
    child.stdin.on("error", () => undefined);
    createInterface({ input: child.stdout }).on("line", (line) => {
      const reply = Json.parse(Reply, line);
      if (!reply) return;
      const answer = shape.safeParse(reply.response.response);
      if (answer.success) done(() => resolve(answer.data));
      else fail(reply.response.error);
    });
    child.stdin.write(`${JSON.stringify({ type: "control_request", request_id: REQUEST_ID, request })}\n`);
  });

export const Control = { ask };
