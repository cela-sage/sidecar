import { statSync } from "node:fs";
import { createConnection } from "node:net";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import z from "zod";
import { isFile, listDir, readFrom, readTextSafe } from "../../../../lib/file.ts";
import { until } from "../../../../lib/polling.ts";
import * as Events from "../../../db/events.ts";
import type { Delivery } from "../../../../shared/types/conversation/status.ts";
import { SessionCommands } from "../../command.ts";
import { Holds } from "./hold.ts";
import { keyOf, projectsHome } from "../list/paths.ts";
import { entryOf, keyFileOf, liveEntries, type RegistryEntry } from "../list/registry.ts";
import { bySidecar, claimsMarker, marked, recorded, signed } from "./marker.ts";
import { Sent } from "./sent.ts";
import { wake } from "./wake.ts";
import { isObject } from "../../../../lib/text.ts";
import { Json } from "../../../../lib/json.ts";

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

export interface SendOptions {
  socketPath: string;
  token: string;
  text: string;
  slug?: string;
  from?: string;
  isRelay?: boolean;
  fromPlugin?: string;
  isMarked?: boolean;
}

export type SendResult = { ok: true } | { ok: false; reason: "refused-by-inbox" | "dropped-as-repeat" };

export type DeliverOptions = Omit<SendOptions, "socketPath" | "token"> & {
  key: string;
  canWake?: boolean;
  isHis?: boolean;
};

const woken = async (key: string): Promise<RegistryEntry | undefined> => {
  return (await wake(key)) ? entryOf(key) : undefined;
};

// The inbox opens before the mod's hooks load, and a frame in that gap reaches Claude as another session's words.
const modHeard = async ({ id, startedAt = 0 }: RegistryEntry, asked: number): Promise<boolean> => {
  const within = z.coerce.number().nonnegative().catch(MOD_MS).parse(process.env.SIDECAR_MOD_MS);
  const isHeard = (): boolean => SessionCommands.heardAt(keyOf(id)) >= startedAt;
  await until(isHeard, { every: MOD_POLL_MS, within: Math.max(startedAt, asked) + within - Date.now() });
  return isHeard();
};

// A passive ask, such as the command list or a stop, passes canWake: false so it never starts a process.
export const deliver = async ({ key, canWake = true, isHis = false, ...given }: DeliverOptions): Promise<Delivery> => {
  const isOwn = isHis || !!given.from || !!given.fromPlugin || given.isMarked === false || isControl(given.text);
  const sent = isOwn ? given : { ...given, text: bySidecar(given.text) };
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
};

const recipientOf = (socketPath: string): RegistryEntry | undefined =>
  liveEntries().find((one) => one.messagingSocketPath === socketPath);

// The mod takes a control itself, so only words for Claude get a verdict back.
const isControl = (text: string): boolean => {
  const value = Json.of(text);
  return isObject(value) && "do" in value && typeof value.do === "string";
};

const markOf = (id: string): Mark | undefined => {
  const path = listDir(projectsHome())
    .map((project) => join(projectsHome(), project, `${id}.jsonl`))
    .find(isFile);
  return path ? { path, size: statSync(path).size } : undefined;
};

const isEnqueue = (line: string): boolean => {
  const row = Json.of(line);
  return isObject(row) && "operation" in row && row.operation === "enqueue";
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
export const sendToInbox = async (options: SendOptions): Promise<SendResult> => {
  const { text, slug, from, isRelay = true } = options;
  if (options.isMarked === false && claimsMarker(text)) return { ok: false, reason: "refused-by-inbox" };
  const since = Events.end();
  const to = recipientOf(options.socketPath);
  const said = isRelay ? signed({ text, from }) : text;
  const transcript = to && !isControl(said) ? markOf(to.id) : undefined;
  if (to && options.isMarked !== false) Sent.record({ key: keyOf(to.id), text: said, fromPlugin: options.fromPlugin });
  const written = await write({ ...options, text: said });
  if (written.ok && from && isRelay) recorded({ from, to: to && keyOf(to.id), text, slug });
  if (!written.ok || !to || !transcript) return written;
  return verdictOf({ key: keyOf(to.id), text: said.trim(), since, transcript });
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
        ...(fromPlugin ? { from_plugin: fromPlugin } : {}),
        message: { role: "user", content: isMarked ? marked({ text, slug, from }) : text },
      });
      socket.write(`${auth}\n${user}\n`, (error) => {
        socket.end();
        finish(!error);
      });
    });
  });
