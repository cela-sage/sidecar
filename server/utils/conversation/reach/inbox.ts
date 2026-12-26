import { createConnection } from "node:net";
import { Host } from "../../../../lib/claude.ts";
import { Pace } from "../../../../lib/pace.ts";
import { readTextSafe } from "../../../../lib/file.ts";
import type { Delivery } from "../../../../shared/types/conversation/status.ts";
import { filled } from "../../../../shared/utils/filled.ts";
import { ClaudeBook } from "../../claude/book.ts";
import { SessionCommands } from "../../command.ts";
import { MessageLog, type DeliveredMessage } from "../../log/index.ts";
import { Arrivals } from "./arrival.ts";
import { Moves } from "../list/move.ts";
import { keyOf } from "../list/paths.ts";
import { entryOf, keyFileOf, liveEntries, type RegistryEntry } from "../list/registry.ts";
import { Landings } from "./landing.ts";
import { bySidecar, claimsMarker, marked, recorded, signed } from "./marker.ts";
import { Sent } from "./sent.ts";
import { wake } from "./wake.ts";
import { isObject } from "../../../../lib/text.ts";
import { Json } from "../../../../lib/json.ts";
import { Env } from "../../../../lib/env.ts";

const HANG_BUDGET_MS = 2000;
const MOD_POLL_MS = 100;
const BACK_POLL_MS = 100;

interface SendOptions {
  socketPath: string;
  token: string;
  text: string;
  slug?: string;
  from?: string;
  isRelay?: boolean;
  /** Sidecar noticed something, and the agent is the one who tells the user. */
  isRaised?: boolean;
  fromPlugin?: string;
  isMarked?: boolean;
}

type SendResult = { ok: true } | { ok: false; reason: "refused-by-inbox" | "dropped-as-repeat" };

type Words = Omit<SendOptions, "socketPath" | "token">;

export type DeliverOptions = Words & {
  key: string;
  canWake?: boolean;
  isHis?: boolean;
};

const woken = async (key: string): Promise<RegistryEntry | undefined> => {
  return (await wake(key)) ? entryOf(key) : undefined;
};

// The inbox opens before the mod's hooks load, and a frame in that gap reaches Claude as another session's words.
const modHeard = async ({ id, startedAt = 0 }: RegistryEntry, asked: number): Promise<boolean> => {
  const isHeard = (): boolean => SessionCommands.heardAt(keyOf(id)) >= startedAt;
  await Pace.until(isHeard, {
    every: MOD_POLL_MS,
    within: Math.max(startedAt, asked) + Env.message.modMs - Date.now(),
  });
  return isHeard();
};

/** Sends words to a running conversation, through the socket its process holds open. */
export const sendTo = async (entry: RegistryEntry, words: Words): Promise<Delivery> => {
  const token = readTextSafe(keyFileOf(entry.pid))?.trim();
  if (!entry.messagingSocketPath || !token) return { delivered: false, reason: "refused-by-inbox" };
  const { messagingSocketPath: socketPath } = entry;
  const key = keyOf(entry.id);
  const result = await Arrivals.during(key, () => sendToInbox({ socketPath, token, ...words }));
  return result.ok ? { delivered: true, session: key } : { delivered: false, reason: result.reason };
};

// A wake beside the one its restart makes would start it twice, so words wait until that is over.
const untilBack = async (given: string): Promise<void> => {
  const key = Moves.latest(given);
  await Pace.until(() => !ClaudeBook.isAway(key), { every: BACK_POLL_MS, within: Env.message.modMs });
};

const hand = async ({ key, canWake = true, isHis = false, ...given }: DeliverOptions): Promise<Delivery> => {
  const isOwn = isHis || !!given.from || !!given.fromPlugin || given.isMarked === false || isControl(given.text);
  const sent = isOwn ? given : { ...given, text: bySidecar(given.text) };
  if (!isControl(sent.text)) await untilBack(key);
  const asked = Date.now();
  const found = entryOf(key) ?? (canWake ? await woken(key) : undefined);
  if (!found) return { delivered: false, reason: canWake && !Host.installed() ? "no-claude-code" : "no-live-session" };
  if (!(await modHeard(found, asked))) return { delivered: false, reason: "mod-not-ready" };
  return sendTo(entryOf(key) ?? found, sent);
};

const byOf = ({ from, fromPlugin, isHis }: DeliverOptions): DeliveredMessage["by"] => {
  if (isHis || fromPlugin) return "you";
  return from ? "agent" : "sidecar";
};

// A passive ask, such as the command list or a stop, passes canWake: false so it never starts a process.
export const deliver = async (options: DeliverOptions): Promise<Delivery> => {
  const { key, text } = options;
  const from = Date.now();
  const sent = await hand(options);
  if (!isControl(text)) MessageLog.delivered({ by: byOf(options), key, ms: Date.now() - from, sent });
  return sent;
};

const recipientOf = (socketPath: string): RegistryEntry | undefined =>
  liveEntries().find((one) => one.messagingSocketPath === socketPath);

// The mod takes a control itself, so only words for Claude get a verdict back.
const isControl = (text: string): boolean => {
  const value = Json.of(text);
  return isObject(value) && "do" in value && typeof value.do === "string";
};

const sendToInbox = async (options: SendOptions): Promise<SendResult> => {
  const { text, slug, from, isRelay = true, isRaised = false } = options;
  if (options.isMarked === false && claimsMarker(text)) return { ok: false, reason: "refused-by-inbox" };
  const to = recipientOf(options.socketPath);
  const said = isRelay ? signed({ text, from }) : text;
  const isHeard = !!to && options.isMarked !== false;
  if (isHeard) Sent.record({ key: keyOf(to.id), text: said, isRaised, fromPlugin: options.fromPlugin });
  const landing =
    isHeard && !isControl(said)
      ? Landings.after({ key: keyOf(to.id), text: said.trim(), within: Env.message.verdictMs })
      : undefined;
  const written = await write({ ...options, text: said });
  if (written.ok && from && isRelay) recorded({ from, to: to && keyOf(to.id), text, slug });
  if (!written.ok) return written;
  return (await landing)?.isDropped ? { ok: false, reason: "dropped-as-repeat" } : written;
};

// With no marker the mod leaves a delivery alone so it never runs as a control, and a vanished listener's leftover socket gets the hang budget.
const write = ({
  socketPath,
  token,
  text,
  slug,
  from,
  fromPlugin,
  isMarked = true,
}: SendOptions): Promise<SendResult> =>
  new Promise((resolve) => {
    let settled = false;
    const socket = createConnection({ path: socketPath });
    const finish = (ok: boolean): void => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (!ok) socket.destroy();
      resolve(ok ? { ok: true } : { ok: false, reason: "refused-by-inbox" });
    };
    const timer = setTimeout(() => finish(false), HANG_BUDGET_MS);
    socket.on("error", () => finish(false));
    socket.on("connect", () => {
      const auth = JSON.stringify({ type: "auth", token });
      const user = JSON.stringify({
        type: "user",
        ...filled({ from_plugin: fromPlugin }),
        message: { role: "user", content: isMarked ? marked({ text, slug, from }) : text },
      });
      socket.write(`${auth}\n${user}\n`, (error) => {
        socket.end();
        finish(!error);
      });
    });
  });
