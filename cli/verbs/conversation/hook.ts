import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import z from "zod";
import { Env } from "../../../lib/env.ts";
import { Json } from "../../../lib/json.ts";
import { Sidecar } from "../../../lib/sidecar/paths.ts";
import type { HookReply } from "../../../shared/types/claude.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { Args } from "../../args.ts";
import { type HookAsk, ServerCall } from "../../client.ts";

type HookEvent = "compact" | "denied" | "model" | "permission" | "start" | "stop";

interface HookRun {
  event: HookEvent;
  input: Record<string, unknown>;
  page?: number;
  pages?: number;
}

const USAGE =
  "sidecar hook <compact|denied|model|permission|start|stop> answers Claude Code, which runs it from hooks/hooks.json";

const Reply = z.object({
  output: z.union([z.string(), z.record(z.string(), z.unknown())]).optional(),
  isWaiting: z.literal(true).optional(),
}) satisfies z.ZodType<HookReply>;

// A start may wait 20 s while a new agent's personality is written, and a permission waits for as long as its card does.
const WAITS: Record<HookEvent, Pick<HookAsk<HookReply>, "waitMs" | "answerMs">> = {
  compact: { waitMs: 0, answerMs: 3000 },
  denied: { waitMs: 10_000, answerMs: 5000 },
  model: { waitMs: 0, answerMs: 3000 },
  permission: { waitMs: Infinity, answerMs: 60_000 },
  start: { waitMs: 8000, answerMs: 25_000 },
  stop: { waitMs: 0, answerMs: 5000 },
};
const REPLAYS = new Set<unknown>(["resume", "fork"]);
const PARENT_MS = 5000;

const isEvent = (word = ""): word is HookEvent => Object.hasOwn(WAITS, word);

// Claude Code can go without ending the hooks it started, and a card must not outlive the agent that waits on it.
const endWithParent = (): void => {
  const parent = process.ppid;
  setInterval(() => process.ppid !== parent && process.exit(0), PARENT_MS).unref();
};

const hear = async ({ event, ...asked }: HookRun): Promise<HookReply | undefined> => {
  const body = { ...asked, ref: randomUUID(), ...filled({ entrypoint: Env.claude.entrypoint }) };
  for (;;) {
    const reply = await ServerCall.hook({ path: event, body, reply: Reply, ...WAITS[event] });
    if (!reply?.isWaiting) return reply;
  }
};

// The rules a server that is down could not pick are handed over at the next turn, so the start gives Sidecar's own.
const unanswered = ({ event, input, page }: HookRun): HookReply =>
  event === "start" && page === 1 && !REPLAYS.has(input.source)
    ? { output: readFileSync(join(Sidecar.root(), "rules", "sidecar.md"), "utf8") }
    : {};

const print = (output: string | object): Promise<void> =>
  new Promise((done) => {
    process.stdout.write(typeof output === "string" ? output : JSON.stringify(output), () => done());
  });

// Claude Code reads any other exit as a failed hook or a refusal, so whatever goes wrong here says nothing.
const run = async (argv: string[]): Promise<number> => {
  const { values, positionals } = Args.read(argv, { switches: ["help"] });
  const [event, page, pages] = positionals;
  if (values.help || !isEvent(event)) return (console.log(USAGE), 0);
  const input = Json.recordOf(Args.textOf("-")) ?? {};
  const asked = { event, input, ...(page ? { page: Number(page), pages: Number(pages) } : {}) };
  endWithParent();
  const { output } = (await hear(asked).catch(() => undefined)) ?? unanswered(asked);
  if (output) await print(output);
  return 0;
};

export const HookCommand = { run };
