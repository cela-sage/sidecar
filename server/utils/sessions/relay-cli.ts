import { execFile } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { promisify } from "node:util";
import z from "zod";
import { Host } from "../../../lib/host/index.ts";
import { Refusal } from "../../../lib/sidecar/refusal.ts";
import type { RelayRow, RelaySaid, RelayOutcome } from "../../../shared/types/relay.ts";
import { sendToInbox, type SendResult } from "./inbox.ts";
import { isKey, keyOf, registryHome } from "./paths.ts";
import { entryOf, keyFileOf, liveEntries, type RegistryEntry } from "./registry.ts";
import { signed } from "./relay.ts";
import { Spawns } from "./spawns.ts";
import { wake } from "./wake.ts";

export interface RelaySend {
  me: string;
  who: string;
  text: string;
  slug?: string;
  isSelf?: boolean;
}

export interface RelayStart {
  me: string;
  text: string;
  cwd: string;
  name?: string;
  model?: string;
  effort?: string;
  agent?: string;
}

const run = promisify(execFile);
const REFUSED: SendResult = { ok: false, reason: "refused-by-inbox" };
const Registry = z.object({ waitingFor: z.string().optional(), status: z.string().optional() });
const Failed = z.object({ stderr: z.string().optional(), message: z.string().optional() }).catch({});

// The parser drops waiting, the one status that changes how a message should read, so it comes from the file.
const statusOf = (entry: RegistryEntry): string => {
  try {
    const raw = Registry.parse(JSON.parse(readFileSync(join(registryHome(), `${entry.pid}.json`), "utf8")));
    return raw.waitingFor ? `waiting (${raw.waitingFor})` : raw.status || "?";
  } catch {
    return entry.status || "?";
  }
};

const rowOf = (entry: RegistryEntry, me: string): RelayRow => ({
  key: keyOf(entry.id),
  status: statusOf(entry),
  name: entry.name || "(unnamed)",
  cwd: entry.cwd || "",
  isSelf: keyOf(entry.id) === me,
});

const sessions = (): RegistryEntry[] => liveEntries().sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));

const list = (me: string): RelayRow[] => sessions().map((one) => rowOf(one, me));

const errorOf = (error: unknown): string => {
  const { stderr, message } = Failed.parse(error);
  return String(stderr || message || error).trim();
};

const woken = async (key: string): Promise<{ hits: RegistryEntry[]; why?: string }> => {
  const isUp = await wake(key).catch((error: unknown) => errorOf(error));
  if (typeof isUp === "string") return { hits: [], why: isUp };
  const entry = isUp ? entryOf(key) : undefined;
  return { hits: entry ? [entry] : [] };
};

const deliver = async (target: RegistryEntry, { me, text, slug }: RelaySend): Promise<RelaySaid> => {
  const keyFile = keyFileOf(target.pid);
  const token = keyFile ? readFileSync(keyFile, "utf8").trim() : "";
  const result =
    token && target.messagingSocketPath
      ? await sendToInbox({
          socketPath: target.messagingSocketPath,
          token,
          text,
          ...(slug ? { slug } : {}),
          ...(me ? { from: me } : {}),
        })
      : REFUSED;
  if (result.ok) return "delivered";
  return result.reason === "dropped-as-repeat" ? "dropped" : "refused";
};

const send = async (asked: RelaySend): Promise<RelayOutcome> => {
  const { me, who, text, isSelf } = asked;
  if (isSelf && !me) throw new Refusal("--self needs the conversation this runs in");
  const all = sessions();
  const needle = (isSelf ? me : who).toLowerCase();
  const live = all.filter((one) =>
    isSelf
      ? keyOf(one.id) === me
      : keyOf(one.id) !== me && (keyOf(one.id) === needle || (one.name || "").toLowerCase().includes(needle)),
  );
  const isWakeable = !live.length && !!text && !isSelf && isKey(needle) && needle !== me;
  const { hits, why: wakeWhy } = isWakeable ? await woken(needle) : { hits: live, why: undefined };
  const [target] = hits;
  if (hits.length !== 1 || !text || !target) {
    const why =
      hits.length === 1
        ? "nothing to send: pass the text after the session"
        : hits.length
          ? "ambiguous, pick a key:"
          : `no live session matches ${JSON.stringify(who)}:`;
    const rows = (hits.length ? hits : all).map((one) => rowOf(one, me));
    return { kind: "unmatched", why: wakeWhy ? `${wakeWhy}\n${why}` : why, rows };
  }
  return { kind: "sent", said: await deliver(target, asked), row: rowOf(target, me), woke: isWakeable };
};

const start = async ({ me, text, cwd, name, model, effort, agent }: RelayStart): Promise<string> => {
  const args = [
    "--bg",
    ...(name ? ["-n", name] : []),
    ...(model ? ["--model", model] : []),
    ...(effort ? ["--effort", effort] : []),
    ...(agent ? ["--agent", agent] : []),
    signed({ text, from: me }),
  ];
  const { stdout } = await run(Host.binary(), args, { cwd, env: Host.env(), encoding: "utf8" }).catch(
    (error: unknown) => {
      throw new Refusal(errorOf(error), 2);
    },
  );
  const plain = stdout.replace(/\x1b\[[0-9;]*m/g, "");
  const [id = plain.trim()] = plain.match(/\b[0-9a-f]{8}\b/) ?? [];
  if (me && isKey(id)) Spawns.record({ key: id, by: me });
  return id;
};

export const RelayCli = { list, send, start };
