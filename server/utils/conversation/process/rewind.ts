import { mkdirSync, readFileSync, truncateSync, writeFileSync, appendFileSync } from "node:fs";
import { join } from "node:path";
import * as Events from "../../../db/events.ts";
import { Json } from "../../../../lib/json.ts";
import { Sidecar } from "../../../../lib/sidecar/paths.ts";
import { Refusal } from "../../../../lib/refusal.ts";
import { isKey } from "../list/paths.ts";
import { Lifecycle } from "./lifecycle.ts";
import { freshJobOf, jobStateOf, type JobEntry } from "../list/jobs.ts";
import { Moves } from "../list/move.ts";
import { Presences } from "../list/presence.ts";
import { transcriptOf } from "../list/transcripts.ts";
import { LiveTurns } from "../turn/live.ts";
import { createSharedRuns } from "../../../../lib/shared-runs.ts";

const canRewind = (job?: JobEntry): boolean => {
  if (!job?.background) return false;
  const isolation = jobStateOf(job.job)?.bgIsolation;
  return !isolation || isolation === "none";
};

export const Rewindable = { is: canRewind };

export interface RewindInput {
  key: string;
  id: string;
}

const TITLES = ["custom-title", "agent-name"];

const rewinding = createSharedRuns();

interface Lines {
  file: Buffer;
  ends: number[];
}

const linesOf = (file: Buffer): Lines => {
  const ends: number[] = [];
  for (let at = file.indexOf(10); at >= 0; at = file.indexOf(10, at + 1)) ends.push(at + 1);
  return { file, ends };
};

const recordAt = ({ file, ends }: Lines, line: number): Record<string, unknown> | undefined =>
  Json.recordOf(file.subarray(ends[line - 1] ?? 0, ends[line]).toString("utf8"));

const lineOf = (lines: Lines, uuid: string): number => {
  const needle = Buffer.from(`"uuid":"${uuid}"`);
  for (let at = lines.file.indexOf(needle); at >= 0; at = lines.file.indexOf(needle, at + 1)) {
    const line = lines.ends.findIndex((end) => end > at);
    if (line >= 0 && recordAt(lines, line)?.uuid === uuid) return line;
  }
  return -1;
};

// What stays is the chain up to the parent of the message's own record, which is where the engine would branch a rewind from.
// The cut is -1 when the message is not in the file and 0 when nothing comes before it.
const cutOf = (file: Buffer, id: string): number => {
  const lines = linesOf(file);
  const own = lineOf(lines, id);
  if (own < 0) return -1;
  const parent = Json.text(recordAt(lines, own)?.parentUuid);
  const at = parent ? lineOf(lines, parent) : -1;
  return at < 0 ? 0 : (lines.ends[at] ?? 0);
};

const checked = (at: number): number => {
  if (at < 0) throw new Refusal("that message is not in the conversation");
  if (!at) throw new Refusal("there is nothing before that message to go back to");
  return at;
};

const titlesIn = (tail: Buffer): string[] => {
  const last = new Map<string, string>();
  for (const line of tail.toString("utf8").split("\n")) {
    const type = Json.text(Json.recordOf(line)?.type);
    if (type && TITLES.includes(type)) last.set(type, line);
  }
  return [...last.values()];
};

const failed = (error: unknown): never => {
  throw new Refusal(
    `it was rewound and did not start again, because ${error instanceof Error ? error.message : "it refused"}`,
  );
};

const cut = async ({ key, id }: RewindInput): Promise<void> => {
  const job = await freshJobOf(key);
  if (!Rewindable.is(job)) throw new Refusal("only a background session outside worktree isolation can be rewound");
  const path = transcriptOf(key)?.path;
  if (!path) throw new Refusal("that conversation has no transcript");
  checked(cutOf(readFileSync(path), id));
  const wasOnline = Presences.ofKey(key) === "online";
  await Lifecycle.stopped(key);
  const file = readFileSync(path);
  const at = checked(cutOf(file, id));
  const tail = file.subarray(at);
  const saved = join(Sidecar.home(), "rewinds", key);
  mkdirSync(saved, { recursive: true });
  writeFileSync(join(saved, `${new Date().toISOString().replaceAll(":", "-")}.jsonl`), tail);
  truncateSync(path, at);
  LiveTurns.forget(key);
  const titles = titlesIn(tail);
  if (titles.length) appendFileSync(path, `${titles.join("\n")}\n`);
  Events.publish({ topic: "conversation.rewound", key, data: { key } });
  console.info(`[rewind] ${key} cut at byte ${at}, ${tail.length} bytes saved to ${saved}`);
  if (wasOnline) await Lifecycle.resume(key).catch(failed);
};

const rewind = (input: RewindInput): Promise<void> => {
  const key = Moves.latest(input.key);
  if (!isKey(key)) return Promise.reject(new Refusal("not a session key"));
  return rewinding(key, () => cut({ ...input, key }));
};

export const Rewind = { rewind };
