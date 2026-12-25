import { atom, read } from "claude-code";
import type { EngineInterface, On, TurnStepChunk } from "claude-code";

import { tellBroken } from "../../broken";
import { Draft } from "./draft";
import { Relay } from "../relay";
import { workedOn } from "../../message";
import { beginCall, endCall } from "../words";
import { entryOf, type HeardRow, type Waited } from "./entry";
import { flush, flushSoon, Outbox, type Waiting } from "./outbox";

// The validator reads an atom only in the file that declares it, so this repeats the one the review hooks write.
const runningTurn = atom({ plugin: "sidecar", key: "running" }, {});

interface LiveStep {
  turnId: string;
  agentId?: string;
  effort?: unknown;
}

const WAITING_MAX = 50;
const OWN_WORDS = "<synthetic>";
const MODED = new Set(["prompt", "tool-result"]);

const results = new Map<string, unknown>();
let waiting: Waited[] = [];
let delivered: string | undefined;
let effort: string | undefined;
let parent: string | undefined;
let sizes: HeardRow["sizes"];
let isSummaryNext = false;
// Claude Code writes an API error as a reply of its own and says what kind it is only a moment later.
let failed: Waiting | undefined;

async function transcriptOf($: EngineInterface): Promise<string> {
  return (await $.session.info()).transcriptPath;
}

async function modeOf($: EngineInterface, door: string): Promise<string | undefined> {
  if (!MODED.has(door)) return undefined;
  return (await $.state.get({ plugin: "engine", key: "mode" })).value;
}

const refOf = (row: HeardRow["row"]): string | undefined => {
  const [block] = row.message.content;
  return row.door === "tool-result" && typeof block?.tool_use_id === "string" ? block.tool_use_id : undefined;
};

const textsOf = (row: HeardRow["row"]): string =>
  row.message.content.flatMap(({ text }) => (typeof text === "string" ? [text] : [])).join("\n");

/** Notes a message as it reaches the conversation, since Claude Code names another session's words only once they are read. */
export const arriveLive = (one: Waited): void => {
  waiting = [...waiting, one].slice(-WAITING_MAX);
};

const waitedOf = (row: HeardRow["row"]): Waited | undefined => {
  if (row.door !== "delivery" && row.door !== "prompt") return undefined;
  const said = textsOf(row);
  const waited = waiting.find(({ text }) => said.includes(Relay.asFramed(text)) || said.includes(text));
  waiting = waiting.filter((one) => one !== waited);
  if (row.door === "delivery") delivered = waited?.text;
  return waited;
};

// The queue names a message as it starts to wait and again as it stops, with nothing on the row to tell which.
const isLeaving = (text: string, at: number): boolean => {
  const isDelivered = delivered === text;
  if (isDelivered) delivered = undefined;
  if (isDelivered || waiting.some((one) => one.text === text)) {
    waiting = waiting.filter((one) => isDelivered || one.text !== text);
    return true;
  }
  arriveLive({ at, text });
  return false;
};

/** Says the mod tells every row from now on, and whether there are older ones the server then reads from the transcript. */
export async function beginLive($: EngineInterface, api: string): Promise<void> {
  const rows = await $.session.messages({ last: 1 });
  const [last] = "deny" in rows ? [] : rows;
  parent ??= last?.uuid;
  Outbox.begin({ path: await transcriptOf($), hasRows: !!last });
  void flush($, api);
}

/** Passes a reply's chunks on and sends what the main conversation's running turn is writing. */
export async function* writtenStep(
  $: EngineInterface,
  { api, step, chunks }: { api: string; step: LiveStep; chunks: AsyncIterable<TurnStepChunk> },
): AsyncGenerator<TurnStepChunk> {
  const isAsked = !step.agentId && (await read($, runningTurn)).turnId === step.turnId;
  if (!isAsked) return yield* chunks;
  effort = step.effort ? String(step.effort) : undefined;
  const path = await transcriptOf($);
  for await (const chunk of chunks) {
    const at = Draft.isOpening(chunk) ? await $.clock.now() : 0;
    if (Draft.add(chunk, at)) {
      Outbox.redraft(path);
      void flushSoon($, api);
    }
    yield chunk;
  }
}

/** A turn that ended leaves nothing being written, whether its reply landed or was stopped. */
export async function endLive($: EngineInterface, api: string): Promise<void> {
  if (failed) Outbox.add(failed);
  const isLeft = Draft.clear();
  if (!failed && !isLeft) return;
  failed = undefined;
  Outbox.redraft(await transcriptOf($));
  void flush($, api);
}

/** The sizes the next compact boundary carries, which only the compaction's own result says. */
export const compactedLive = (measured: HeardRow["sizes"]): void => {
  sizes = measured;
};

/** Adds a notice of the mod's own and tells it too, because Claude Code never runs a mod's hooks on the mod's own calls. */
export async function appendLive($: EngineInterface, { api, text }: { api: string; text: string }): Promise<void> {
  const [at, path] = await Promise.all([$.clock.now(), transcriptOf($)]);
  const kept = await $.session.append({ message: { type: "system", content: [{ type: "text", text }] } });
  if (!kept.message) return;
  const { message, uuid } = kept;
  const entry = entryOf({
    at,
    parent,
    row: { message, uuid, door: "note", origin: { kind: "plugin", name: "sidecar" } },
  });
  parent = uuid;
  if (!entry) return;
  Outbox.add({ path, entry });
  void flush($, api);
}

/** Tells Sidecar's server every row the conversation keeps, as it is kept. */
export const registerLive = (on: On, api: string): void => {
  on("session.append", async ($, e, next) => {
    if (e.agentId) return next(e);
    const [at, path, mode] = await Promise.all([$.clock.now(), transcriptOf($), modeOf($, e.door)]);
    const kept = await next(e);
    if (!kept.message) return kept;
    const row = { ...e, message: kept.message };
    const ref = refOf(row);
    const isSummary = isSummaryNext && row.message.type === "user";
    const entry = entryOf({
      at,
      effort,
      mode,
      parent,
      row,
      isSummary,
      result: ref ? results.get(ref) : undefined,
      sizes: row.message.name === "compact_boundary" ? sizes : undefined,
      isLeaving: e.door === "queue" && isLeaving(textsOf(row), at),
      waited: waitedOf(row),
    });
    if (ref) results.delete(ref);
    if (isSummary) isSummaryNext = false;
    if (row.message.name === "compact_boundary") isSummaryNext = true;
    if (e.door !== "queue") parent = kept.uuid;
    if (e.door === "response")
      Draft.land(row.message.content[0]?.type === "tool_use" ? "tool" : (row.message.content[0]?.type ?? ""));
    if (entry && "model" in e.origin && e.origin.model === OWN_WORDS) failed = { path, entry };
    else if (entry) {
      Outbox.add({ path, entry });
      void flush($, api);
    }
    return kept;
  }).catch(($, _e, next) => tellBroken($, { api, hook: "session.append", next }));

  on("classic.StopFailure", async ($, e, next) => {
    if (failed && !e.agent_id) {
      Outbox.add({ ...failed, entry: { ...failed.entry, isApiErrorMessage: true, error: e.error } });
      failed = undefined;
      void flush($, api);
    }
    return next(e);
  }).catch(($, _e, next) => tellBroken($, { api, hook: "classic.StopFailure", next }));

  on("tool.call", async ($, e, next) => {
    if (!e.agentId) workedOn(e.tool);
    if (!e.agentId) beginCall(e.tool_use_id);
    const done = await next(e).finally(() => endCall(e.tool_use_id));
    if (!e.agentId && done.result) results.set(e.tool_use_id, done.result);
    return done;
  }).catch(($, _e, next) => tellBroken($, { api, hook: "tool.call", next }));
};
