import { readdirSync, statSync } from "node:fs";
import { createConnection } from "node:net";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import z from "zod";
import { isFile, readFrom, readTextSafe } from "../../../lib/files.ts";
import * as Events from "../../db/events.ts";
import type { Delivery } from "../../../shared/types/session.ts";
import { SessionCommands } from "./commands.ts";
import { Holds } from "./holds.ts";
import { keyOf, projectsHome } from "./paths.ts";
import { entryOf, keyFileOf, liveEntries, type RegistryEntry } from "./registry.ts";
import { claimsMarker, marked, recorded, signed } from "./relay.ts";
import { wake } from "./wake.ts";
import { isObject } from "../../../lib/text.ts";

const HANG_BUDGET_MS = 2000;
const VERDICT_POLL_MS = 25;
const ENQUEUE_GRACE_MS = 5000;
const MOD_MS = 60_000;
const MOD_POLL_MS = 100;

interface Mark {
  path: string;
  size: number;
}

interface Verdict {
  key: string;
  text: string;
  since: number;
  transcript: Mark;
}

export type SendOptions = {
  socketPath: string;
  token: string;
  text: string;
  slug?: string;
  from?: string;
  isRelay?: boolean;
  fromPlugin?: string;
  isMarked?: boolean;
};

export type SendResult = { ok: true } | { ok: false; reason: "refused-by-inbox" | "dropped-as-repeat" };

export type DeliverOptions = Omit<SendOptions, "socketPath" | "token"> & { key: string; canWake?: boolean };

const woken = async (key: string): Promise<RegistryEntry | undefined> => {
  return (await wake(key)) ? entryOf(key) : undefined;
};

// The inbox opens before the mod's hooks load, and a frame in that gap reaches Claude as another session's words.
const modHeard = async ({ id, startedAt = 0 }: RegistryEntry, asked: number): Promise<boolean> => {
  const within = z.coerce.number().nonnegative().catch(MOD_MS).parse(process.env.SIDECAR_MOD_MS);
  const isHeard = (): boolean => SessionCommands.heardAt(keyOf(id)) >= startedAt;
  for (const until = Math.max(startedAt, asked) + within; !isHeard() && Date.now() < until; ) await sleep(MOD_POLL_MS);
  return isHeard();
};

// A passive ask, such as the command list or a stop, passes canWake: false so it never starts a process.
export async function deliver({ key, canWake = true, ...sent }: DeliverOptions): Promise<Delivery> {
  const asked = Date.now();
  const found = entryOf(key) ?? (canWake ? await woken(key) : undefined);
  if (!found) return { delivered: false, reason: "no-live-session" };
  if (!(await modHeard(found, asked))) return { delivered: false, reason: "mod-not-ready" };
  if (!isControl(sent.text)) await Holds.until(key);
  const entry = entryOf(key) ?? found;
  const token = readTextSafe(keyFileOf(entry.pid))?.trim();
  if (!entry.messagingSocketPath || !token) return { delivered: false, reason: "refused-by-inbox" };
  const result = await sendToInbox({ socketPath: entry.messagingSocketPath, token, ...sent });
  return result.ok ? { delivered: true, session: keyOf(entry.id) } : { delivered: false, reason: result.reason };
}

const recipientOf = (socketPath: string): RegistryEntry | undefined =>
  liveEntries().find((one) => one.messagingSocketPath === socketPath);

// The mod takes a control itself, so only words for Claude get a verdict back.
const isControl = (text: string): boolean => {
  try {
    const value: unknown = JSON.parse(text);
    return isObject(value) && "do" in value && typeof value.do === "string";
  } catch {
    return false;
  }
};

const markOf = (id: string): Mark | undefined => {
  let projects: string[];
  try {
    projects = readdirSync(projectsHome());
  } catch {
    return undefined;
  }
  const path = projects.map((project) => join(projectsHome(), project, `${id}.jsonl`)).find(isFile);
  return path ? { path, size: statSync(path).size } : undefined;
};

const isEnqueue = (line: string): boolean => {
  try {
    const row: unknown = JSON.parse(line);
    return isObject(row) && "operation" in row && row.operation === "enqueue";
  } catch {
    return false;
  }
};

const hasLanded = ({ key, text, since }: Omit<Verdict, "transcript">): boolean =>
  Events.read(since).events.some(
    (one) => one.topic === "message.landed" && one.data.key === key && one.data.text === text,
  );

// Claude Code's drop notice is throttled, but it never writes an enqueue record for a repeat it drops.
const verdictOf = async ({ transcript, ...said }: Verdict): Promise<SendResult> => {
  const within = z.coerce.number().nonnegative().catch(3000).parse(process.env.SIDECAR_VERDICT_MS);
  const landedBy = Date.now() + within;
  let keptBy: number | undefined;
  while (Date.now() < (keptBy ?? landedBy)) {
    keptBy ??= hasLanded(said) ? Date.now() + ENQUEUE_GRACE_MS : undefined;
    if (keptBy && readFrom(transcript.path, transcript.size).split("\n").some(isEnqueue)) return { ok: true };
    await sleep(VERDICT_POLL_MS);
  }
  return keptBy ? { ok: false, reason: "dropped-as-repeat" } : { ok: true };
};

// Nitro auto-imports every server util, so a bare `send` would shadow h3's own response helper.
export async function sendToInbox(options: SendOptions): Promise<SendResult> {
  const { text, slug, from, isRelay = true } = options;
  if (options.isMarked === false && claimsMarker(text)) return { ok: false, reason: "refused-by-inbox" };
  const since = Events.end();
  const to = recipientOf(options.socketPath);
  const said = isRelay ? signed({ text, from }) : text;
  const transcript = to && !isControl(said) ? markOf(to.id) : undefined;
  const written = await write({ ...options, text: said });
  if (written.ok && from && isRelay) recorded({ from, to: to && keyOf(to.id), text, slug });
  if (!written.ok || !to || !transcript) return written;
  return verdictOf({ key: keyOf(to.id), text: said.trim(), since, transcript });
}

// With no marker the mod leaves a delivery alone, so Claude Code stores it framed as another session's and it never runs as a control.
const write = ({ socketPath, token, text, slug, from, fromPlugin, isMarked = true }: SendOptions): Promise<SendResult> =>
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
      const user = JSON.stringify({
        type: "user",
        ...(fromPlugin ? { from_plugin: fromPlugin } : {}),
        message: { role: "user", content: isMarked ? marked({ text, slug, from }) : text },
      });
      socket.write(`${auth}\n${user}\n`, (error) => {
        socket.end();
        finish(!error);
      });
    });
  });
