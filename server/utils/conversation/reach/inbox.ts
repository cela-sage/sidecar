import { createConnection } from "node:net";
import { Host } from "../../../../lib/claude.ts";
import { Pace } from "../../../../lib/pace.ts";
import { readTextSafe } from "../../../../lib/file.ts";
import type { Delivery } from "../../../../shared/types/conversation/status.ts";
import { filled } from "../../../../shared/utils/filled.ts";
import { ClaudeBook } from "../../claude/book.ts";
import { SessionCommands } from "../../command.ts";
import { MessageLog, type DeliveredMessage } from "../../log/index.ts";
import { Naps } from "../sleep/naps.ts";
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
  key: string;
  socketPath: string;
  token: string;
  text: string;
  slug?: string;
  from?: string;
  beside?: string;
  isAnswer?: boolean;
  isRelay?: boolean;
  isHandover?: boolean;
  isRaised?: boolean;
  fromPlugin?: string;
  isMarked?: boolean;
}

type Words = Omit<SendOptions, "key" | "socketPath" | "token">;

const REFUSED: Delivery = { delivered: false, reason: "refused-by-inbox" };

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

const sendTo = async (entry: RegistryEntry, words: Words): Promise<Delivery> => {
  const token = readTextSafe(keyFileOf(entry.pid))?.trim();
  if (!entry.messagingSocketPath || !token) return REFUSED;
  const { messagingSocketPath: socketPath } = entry;
  const key = keyOf(entry.id);
  return Arrivals.during(key, () => sendToInbox({ key, socketPath, token, ...words }));
};

// A wake beside the one its restart makes would start it twice, and words to one that falls asleep would go with its process.
const untilBack = async (given: string): Promise<void> => {
  const key = Moves.latest(given);
  Arrivals.wrote(key);
  await Pace.until(() => !ClaudeBook.isAway(key) && !Naps.isFalling(key), {
    every: BACK_POLL_MS,
    within: Env.message.modMs,
  });
};

const hand = async ({ key, canWake = true, isHis = false, ...given }: DeliverOptions): Promise<Delivery> => {
  const isOwn = isHis || !!given.from || !!given.fromPlugin || given.isMarked === false || isControl(given.text);
  const sent = isOwn ? given : { ...given, text: bySidecar(given.text) };
  const reach = async (): Promise<Delivery> => {
    const asked = Date.now();
    const found = entryOf(key) ?? (canWake ? await woken(key) : undefined);
    if (!found)
      return { delivered: false, reason: canWake && !Host.installed() ? "no-claude-code" : "no-live-session" };
    if (!(await modHeard(found, asked))) return { delivered: false, reason: "mod-not-ready" };
    return sendTo(entryOf(key) ?? found, sent);
  };
  if (isControl(sent.text)) return reach();
  return Arrivals.during(Moves.latest(key), async () => {
    await untilBack(key);
    return reach();
  });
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

const isControl = (text: string): boolean => {
  const value = Json.of(text);
  return isObject(value) && "do" in value && typeof value.do === "string";
};

const sendToInbox = async (options: SendOptions): Promise<Delivery> => {
  const { text, beside, slug, from, isRelay = true, isAnswer = false, isHandover = false, isRaised = false } = options;
  if (options.isMarked === false && claimsMarker(text)) return REFUSED;
  const to = recipientOf(options.socketPath);
  const said = isRelay ? signed({ text, from }) : text;
  const isHeard = !!to && options.isMarked !== false;
  if (isHeard)
    Sent.record({
      key: keyOf(to.id),
      text: said,
      beside,
      isAnswer,
      isHandover,
      isRaised,
      fromPlugin: options.fromPlugin,
    });
  const landing =
    isHeard && !isControl(said)
      ? Landings.after({ key: keyOf(to.id), text: said.trim(), within: Env.message.verdictMs })
      : undefined;
  if (!(await write({ ...options, text: said }))) return REFUSED;
  if (from && isRelay) recorded({ from, to: to && keyOf(to.id), text, slug });
  return (await landing)?.isDropped
    ? { delivered: false, reason: "dropped-as-repeat" }
    : { delivered: true, session: options.key };
};

// With no marker the mod leaves a delivery alone so it never runs as a control, and a vanished listener's leftover socket gets the hang budget.
const write = ({ socketPath, token, text, slug, from, fromPlugin, isMarked = true }: SendOptions): Promise<boolean> =>
  new Promise((resolve) => {
    let settled = false;
    const socket = createConnection({ path: socketPath });
    const finish = (isWritten: boolean): void => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (!isWritten) socket.destroy();
      resolve(isWritten);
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
