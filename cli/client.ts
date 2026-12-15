import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import z from "zod";
import { Host } from "../lib/host/index.ts";
import { until } from "../lib/polling.ts";
import { LaunchAgent } from "../lib/sidecar/launch-agent.ts";
import { Refusal } from "../lib/sidecar/refusal.ts";
import { CliSecret } from "../lib/sidecar/secret.ts";
import { SidecarConfig } from "../lib/sidecar/config.ts";
import { SidecarServer } from "../lib/sidecar/server.ts";

export interface ServerAsk<T> {
  address: string;
  path: string;
  body: object;
  reply: z.ZodType<T>;
  isOnce?: boolean;
}

export interface TaskAsk<T> extends Omit<ServerAsk<T>, "body"> {
  slug: string;
  fields: object;
}

type Waiting = "down" | "old";

type Outcome<T> = { kind: "answer"; value: T } | { kind: Waiting };

const WAIT_MS = 30_000;
const POLL_MS = 500;
const KICK_MS = 5000;
const NEVER_SENT = new Set(["ECONNREFUSED", "ENOTFOUND", "EAI_AGAIN", "EADDRNOTAVAIL", "UND_ERR_CONNECT_TIMEOUT"]);
// A retry on a kept-alive socket the old server just closed would read as a post that may have landed.
const HEADERS = { "content-type": "application/json", accept: "application/json", connection: "close" };

const Cause = z.object({ code: z.string().optional() }).catch({});
const Failure = z.object({ message: z.string().optional(), data: z.object({ code: z.number() }).optional() }).catch({});

const WAITS: Record<Waiting, (address: string, seconds: number) => string> = {
  down: (address, seconds) => `the sidecar is not answering at ${address}, so this waits up to ${seconds} s`,
  old: (address, seconds) =>
    `the sidecar at ${address} runs an older build than this CLI, so this waits up to ${seconds} s for its restart`,
};

const GAVE_UP: Record<Waiting, (address: string, seconds: number) => string> = {
  down: (address, seconds) =>
    `the sidecar did not answer at ${address} for ${seconds} s, so nothing happened. Opening the Sidecar app starts it`,
  old: (address) =>
    `the sidecar at ${address} runs an older build than this CLI, so nothing happened. The release that moved this CLI has not restarted it yet, so try again in a minute and tell ${SidecarConfig.user()} if it lasts`,
};

const neverSent = (error: unknown): boolean =>
  error instanceof Error && NEVER_SENT.has(Cause.parse(error.cause).code ?? "");

const answered = async <T>({ path, reply: schema }: ServerAsk<T>, reply: Response): Promise<T> => {
  const said: unknown = await reply.json().catch(() => undefined);
  if (reply.ok) {
    const read = schema.safeParse(said);
    if (read.success) return read.data;
    throw new Refusal(`the sidecar answered ${path} in a shape this CLI cannot read`);
  }
  const { message, data } = Failure.parse(said);
  if (reply.status === 409 && message) throw new Refusal(message, data?.code);
  throw new Refusal(`the sidecar answered ${reply.status} on ${path}: ${message ?? "no reason given"}`);
};

// An older build answers a path it does not know with its page and a 200, so only JSON counts as an answer.
const attempt = async <T>(ask: ServerAsk<T>, end: number): Promise<Outcome<T>> => {
  const { address, path, body, isOnce } = ask;
  const reply = await fetch(`${address}${path}`, {
    method: "POST",
    headers: { ...HEADERS, [CliSecret.HEADER]: CliSecret.read() },
    body: JSON.stringify(body),
    ...(isOnce ? {} : { signal: AbortSignal.timeout(Math.max(end - Date.now(), 1)) }),
  }).catch((error: unknown) => {
    if (isOnce && !neverSent(error))
      throw new Refusal(
        `the sidecar at ${address} dropped this while it handled it, so it may have landed: look before you run it again`,
      );
    return undefined;
  });
  if (!reply) return { kind: "down" };
  if (!reply.headers.get("content-type")?.includes("json")) return { kind: "old" };
  return { kind: "answer", value: await answered(ask, reply) };
};

const waitMs = (): number => z.coerce.number().nonnegative().catch(WAIT_MS).parse(process.env.SIDECAR_WAIT_MS);

// launchd refuses a start while it still tears an old copy down, so a server that stays down is kicked again.
const kicker = (): (() => void) => {
  let kicked = 0;
  return () => {
    if (Date.now() - kicked < KICK_MS) return;
    kicked = Date.now();
    LaunchAgent.start();
  };
};

const post = async <T>(ask: ServerAsk<T>): Promise<T> => {
  const seconds = waitMs() / 1000;
  const end = Date.now() + waitMs();
  const kick = kicker();
  let told = false;
  for (;;) {
    const outcome = await attempt(ask, end);
    if (outcome.kind === "answer") return outcome.value;
    if (Date.now() >= end) throw new Refusal(GAVE_UP[outcome.kind](ask.address, seconds));
    if (!told) console.error(WAITS[outcome.kind](ask.address, seconds));
    if (outcome.kind === "down") kick();
    told = true;
    await sleep(POLL_MS);
  }
};

const ready = async (): Promise<void> => {
  if (await SidecarServer.isUp()) return;
  const seconds = waitMs() / 1000;
  const kick = kicker();
  console.error(WAITS.down(SidecarServer.url, seconds));
  const isUp = await until(
    async () => {
      kick();
      return SidecarServer.isUp();
    },
    { every: POLL_MS, within: waitMs() },
  );
  if (!isUp) throw new Refusal(GAVE_UP.down(SidecarServer.url, seconds));
};

const sessionOf = (): string => Host.session();

// The server's working directory is not this one, so a relative path has to arrive whole.
const givenOf = (slug: string): string => (slug.includes("/") && existsSync(slug) ? resolve(slug) : slug);

const onTask = <T>({ slug, fields, ...ask }: TaskAsk<T>): Promise<T> =>
  post({ ...ask, body: { given: givenOf(slug), session: sessionOf(), ...fields } });

export const ServerCall = {
  address: SidecarServer.url,
  givenOf,
  loopback: SidecarServer.loopback,
  onTask,
  post,
  ready,
  sessionOf,
};
