import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import z from "zod";
import { Host } from "../lib/claude.ts";
import { LaunchAgent } from "../lib/sidecar/launch-agent.ts";
import { Refusal } from "../lib/refusal.ts";
import { isLiveRoot } from "../lib/sidecar/paths.ts";
import { CliSecret } from "../lib/sidecar/secret.ts";
import { SidecarConfig } from "../lib/config.ts";
import { SidecarServer } from "../lib/server/address.ts";
import { Env } from "../lib/env.ts";
import { Pace } from "../lib/pace.ts";
import type { ToolName } from "../shared/utils/tool/name.ts";

export interface ServerAsk<T> {
  path: string;
  body?: object;
  reply: z.ZodType<T>;
  isOnce?: boolean;
  signal?: AbortSignal;
}

export interface HookAsk<T> extends Omit<ServerAsk<T>, "isOnce"> {
  waitMs: number;
  answerMs: number;
}

export interface TaskAsk<T> extends Omit<ServerAsk<T>, "body"> {
  slug: string;
  fields?: object;
}

type Waiting = "down" | "old" | "test";

type Outcome<T> = { kind: "answer"; value: T } | { kind: Waiting };

const address = SidecarServer.loopback;
// Only the installed server is launchd's to start, so a test copy waits for its own.
const DOWN: Waiting = isLiveRoot() ? "down" : "test";
const POLL_MS = 500;
const KICK_MS = 5000;
const kicks = Pace.tries(KICK_MS);
const NEVER_SENT = new Set(["ECONNREFUSED", "ENOTFOUND", "EAI_AGAIN", "EADDRNOTAVAIL", "UND_ERR_CONNECT_TIMEOUT"]);
// A retry on a kept-alive socket the old server just closed would read as a post that may have landed.
const HEADERS = { "content-type": "application/json", accept: "application/json", connection: "close" };

const Said = z.object({ said: z.string() });
const Told = z.object({ text: z.string() });
const Cause = z.object({ code: z.string().optional() }).catch({});
const Failure = z.object({ message: z.string().optional(), data: z.object({ code: z.number() }).optional() }).catch({});

const WAITS: Record<Waiting, (address: string, seconds: number) => string> = {
  down: (address, seconds) => `Sidecar is not answering at ${address}, so this waits up to ${seconds} s`,
  old: (address, seconds) =>
    `Sidecar at ${address} runs an older build than this CLI, so this waits up to ${seconds} s for its restart`,
  test: (address, seconds) =>
    `the test copy is not answering at ${address}, so this waits up to ${seconds} s and leaves the installed Sidecar as it is`,
};

const GAVE_UP: Record<Waiting, (address: string, seconds: number) => string> = {
  down: (address, seconds) =>
    `Sidecar did not answer at ${address} for ${seconds} s, so nothing happened. Opening Sidecar starts it`,
  old: (address) =>
    `Sidecar at ${address} runs an older build than this CLI, so nothing happened. The release that moved this CLI has not restarted it yet, so try again in a minute and tell ${SidecarConfig.user()} if it lasts`,
  test: (address, seconds) =>
    `the test copy did not answer at ${address} for ${seconds} s, so nothing happened. Start its server again`,
};

const neverSent = (error: unknown): boolean =>
  error instanceof Error && NEVER_SENT.has(Cause.parse(error.cause).code ?? "");

const answered = async <T>({ path, reply: schema }: ServerAsk<T>, reply: Response): Promise<T> => {
  const said: unknown = await reply.json().catch(() => undefined);
  if (reply.ok) {
    const read = schema.safeParse(said);
    if (read.success) return read.data;
    throw new Refusal(`Sidecar answered ${path} in a shape this CLI cannot read`);
  }
  const { message, data } = Failure.parse(said);
  if (reply.status === 409 && message) throw new Refusal(message, data?.code);
  throw new Refusal(`Sidecar answered ${reply.status} on ${path}: ${message ?? "no reason given"}`);
};

// An older build answers a path it does not know with its page and a 200, so only JSON counts as an answer.
const attempt = async <T>(ask: ServerAsk<T>, timeoutMs: number): Promise<Outcome<T>> => {
  const { path, body = {}, isOnce, signal } = ask;
  const reply = await fetch(`${address}${path}`, {
    method: "POST",
    headers: { ...HEADERS, [CliSecret.HEADER]: CliSecret.read(), [CliSecret.SESSION]: Host.session() },
    body: JSON.stringify(body),
    signal: isOnce ? signal : AbortSignal.timeout(timeoutMs),
  }).catch((error: unknown) => {
    if (isOnce && !neverSent(error))
      throw new Refusal(
        `Sidecar at ${address} dropped this while it handled it, so it may have landed: look before you run it again`,
      );
    return undefined;
  });
  if (!reply) return { kind: DOWN };
  if (!reply.headers.get("content-type")?.includes("json")) return { kind: "old" };
  return { kind: "answer", value: await answered(ask, reply) };
};

// launchd refuses a start while it still tears an old copy down, so a server that stays down is kicked again.
const kick = (): void => {
  if (kicks.take("server")) LaunchAgent.start();
};

const post = async <T>(ask: ServerAsk<T>): Promise<T> => {
  const seconds = Env.server.waitMs / 1000;
  const end = Date.now() + Env.server.waitMs;
  let told = false;
  for (;;) {
    const outcome = await attempt(ask, Math.max(end - Date.now(), 1));
    if (outcome.kind === "answer") return outcome.value;
    if (Date.now() >= end) throw new Refusal(GAVE_UP[outcome.kind](address, seconds));
    if (!told) console.error(WAITS[outcome.kind](address, seconds));
    if (outcome.kind === "down") kick();
    told = true;
    await sleep(POLL_MS);
  }
};

// The server's working directory is not this one, so a relative path has to arrive whole.
const givenOf = (slug: string): string => (slug.includes("/") && existsSync(slug) ? resolve(slug) : slug);

const ask = <T>({ path, body, ...rest }: ServerAsk<T>): Promise<T> =>
  post({ ...rest, path: `/api/cli/${path}`, body: { session: Host.session(), ...body } });

const say = async (path: string, body: object): Promise<number> => {
  const { said } = await ask({ path, body, reply: Said, isOnce: true });
  console.log(said);
  return 0;
};

/** Does what an agent's tool of that name does, for a terminal and for an agent that has no tools yet. */
const told = async (name: ToolName, input: object): Promise<string> => {
  const { text } = await ask({ path: `tool/${name}`, body: input, reply: Told, isOnce: true });
  return text;
};

const tool = async (name: ToolName, input: object): Promise<number> => {
  console.log(await told(name, input));
  return 0;
};

/** Asks for a hook of Claude Code, which goes on without Sidecar, so nobody is told of a server that stays down. */
const hook = async <T>({ path, waitMs, answerMs, ...rest }: HookAsk<T>): Promise<T | undefined> => {
  for (const end = Date.now() + waitMs; ; await sleep(POLL_MS)) {
    const outcome = await attempt({ ...rest, path: `/api/cli/hook/${path}` }, answerMs);
    if (outcome.kind === "answer") return outcome.value;
    if (Date.now() + POLL_MS > end || LaunchAgent.isClosed()) return undefined;
  }
};

const onTask = <T>({ slug, fields, ...rest }: TaskAsk<T>): Promise<T> =>
  ask({ ...rest, body: { given: givenOf(slug), ...fields } });

export const ServerCall = {
  address: SidecarServer.url,
  ask,
  givenOf,
  hook,
  loopback: address,
  onTask,
  post,
  say,
  told,
  tool,
};
