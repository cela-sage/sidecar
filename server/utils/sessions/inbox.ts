import { createConnection } from "node:net";
import { setTimeout as sleep } from "node:timers/promises";
import z from "zod";
import { readTextSafe } from "../../../lib/files.ts";
import * as Events from "../../../lib/sidecar/events.ts";
import type { Delivery } from "../../../shared/types/session.ts";
import { keyOf } from "./paths.ts";
import { entryOf, keyFileOf, liveEntries, type RegistryEntry } from "./registry.ts";
import { marked, recorded } from "./relay.ts";
import { wake } from "./wake.ts";

const HANG_BUDGET_MS = 2000;
const VERDICT_POLL_MS = 25;
const REPEAT_GRACE_MS = 300;

interface Verdict {
  key: string;
  text: string;
  since: number;
}

export type SendOptions = {
  socketPath: string;
  token: string;
  text: string;
  slug?: string;
  from?: string;
  isRelay?: boolean;
};

export type SendResult = { ok: true } | { ok: false; reason: "refused-by-inbox" | "dropped-as-repeat" };

export type DeliverOptions = Omit<SendOptions, "socketPath" | "token"> & { key: string; canWake?: boolean };

const woken = async (key: string): Promise<RegistryEntry | undefined> => {
  const isUp = await wake(key).catch((error: unknown) => {
    console.error(`[wake] could not resume ${key}`, error);
    return false;
  });
  return isUp ? entryOf(key) : undefined;
};

// A passive ask, such as the command list or a stop, passes canWake: false so it never starts a process.
export async function deliver({ key, canWake = true, ...sent }: DeliverOptions): Promise<Delivery> {
  const entry = entryOf(key) ?? (canWake ? await woken(key) : undefined);
  if (!entry) return { delivered: false, reason: "no-live-session" };
  const token = readTextSafe(keyFileOf(entry.pid))?.trim();
  if (!entry.messagingSocketPath || !token) return { delivered: false, reason: "refused-by-inbox" };
  const result = await sendToInbox({ socketPath: entry.messagingSocketPath, token, ...sent });
  return result.ok ? { delivered: true, session: keyOf(entry.id) } : { delivered: false, reason: result.reason };
}

const recipientOf = (socketPath: string): string | undefined => {
  const entry = liveEntries().find((one) => one.messagingSocketPath === socketPath);
  return entry && keyOf(entry.id);
};

// The mod takes a control itself, so only words for Claude get a verdict back.
const isControl = (text: string): boolean => {
  try {
    const value: unknown = JSON.parse(text);
    return typeof value === "object" && !!value && "do" in value && typeof value.do === "string";
  } catch {
    return false;
  }
};

// Every mod reports a message landed as it takes it, and Claude Code's notice of a dropped repeat follows within the grace.
const verdictOf = async ({ key, text, since }: Verdict): Promise<SendResult> => {
  const within = z.coerce.number().nonnegative().catch(3000).parse(process.env.SIDECAR_VERDICT_MS);
  let landed: number | undefined;
  for (const until = Date.now() + within; Date.now() < until; await sleep(VERDICT_POLL_MS)) {
    const said = Events.read(since).events.filter(
      (one) =>
        (one.topic === "message.landed" || one.topic === "message.dropped") &&
        one.data.key === key &&
        one.data.text === text,
    );
    if (said.some((one) => one.topic === "message.dropped")) return { ok: false, reason: "dropped-as-repeat" };
    if (said.length) landed ??= Date.now();
    if (landed && Date.now() - landed >= REPEAT_GRACE_MS) return { ok: true };
  }
  return { ok: true };
};

// Nitro auto-imports every server util, so a bare `send` would shadow h3's own response helper.
export async function sendToInbox(options: SendOptions): Promise<SendResult> {
  const since = Events.end();
  const to = recipientOf(options.socketPath);
  const written = await write(options, to);
  if (!written.ok || !to || isControl(options.text)) return written;
  return verdictOf({ key: to, text: options.text.trim(), since });
}

const write = (
  { socketPath, token, text, slug, from, isRelay = true }: SendOptions,
  to?: string,
): Promise<SendResult> =>
  new Promise((resolve) => {
    let settled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const socket = createConnection({ path: socketPath });
    const finish = (ok: boolean): void => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (!ok) socket.destroy();
      resolve(ok ? { ok: true } : { ok: false, reason: "refused-by-inbox" });
    };
    // A vanished listener leaves the socket file behind; two seconds is the hang budget.
    timer = setTimeout(() => finish(false), HANG_BUDGET_MS);
    socket.on("error", () => finish(false));
    socket.on("connect", () => {
      const auth = JSON.stringify({ type: "auth", token });
      const user = JSON.stringify({ type: "user", message: { role: "user", content: marked({ text, slug, from }) } });
      socket.write(`${auth}\n${user}\n`, (error) => {
        socket.end();
        if (!error && from && isRelay) recorded({ from, to, text, slug });
        finish(!error);
      });
    });
  });
