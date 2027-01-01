import { pick } from "es-toolkit";
import { Json } from "../../../../lib/json.ts";
import { isObject } from "../../../../lib/text.ts";
import { Reminder } from "../../../../shared/utils/conversation/reminder.ts";
import { ReadOn, type Row } from "../row/read-on.ts";
import { eventsOf, type Spawn, type ToolCall, type TurnEvent } from "./call.ts";

type Entry = Record<string, unknown>;

export interface Boundary {
  at: number;
  prompt: string;
}

export interface Walked {
  boundaries: Boundary[];
  events: TurnEvent[];
  spawns: Map<string, Spawn>;
}

interface Walking extends Walked {
  pending: Map<string, ToolCall>;
}

const PROMPT_CHARS = 400;
const WALKS_KEPT = 512;
const COMMAND = /<command-name>([\s\S]*?)<\/command-name>|<command-args>([\s\S]*?)<\/command-args>/g;
const NOISE = /^(<local-command-(stdout|stderr)>|\[Request interrupted by user)/;

const contentOf = ({ message }: Entry): unknown => Json.record(message)?.content;

const blocksOf = (entry: Entry): Entry[] => {
  const content = contentOf(entry);
  return Array.isArray(content) ? content.filter((one): one is Entry => isObject(one)) : [];
};

const promptOf = (entry: Entry): string | undefined => {
  const content = contentOf(entry);
  const texts = blocksOf(entry).map((one) => (one.type === "text" ? (Json.text(one.text) ?? "") : ""));
  const stripped = Reminder.strip(typeof content === "string" ? content : texts.join(""));
  if (!stripped || NOISE.test(stripped)) return undefined;
  if (!stripped.startsWith("<command-")) return stripped.slice(0, PROMPT_CHARS);
  const parts = [...stripped.matchAll(COMMAND)].map((one) => (one[1] || one[2] || "").trim()).filter(Boolean);
  return parts.length ? parts.join(" ").slice(0, PROMPT_CHARS) : undefined;
};

// An Agent call counts at the call, because a running agent has no result yet.
const called = ({ events, pending, spawns }: Walking, entry: Entry): void => {
  for (const block of blocksOf(entry)) {
    const id = Json.text(block.id);
    const name = Json.text(block.name);
    const input = Json.record(block.input);
    if (block.type !== "tool_use" || !id || !name || !input) continue;
    if (name !== "Agent") {
      pending.set(id, { name, input });
      continue;
    }
    const agent = Json.text(input.name) ?? Json.text(input.subagent_type) ?? "agent";
    const spawn: Spawn = { agent, description: Json.text(input.description) };
    spawns.set(id, spawn);
    const at = Json.at(entry.timestamp);
    if (at) events.push({ at, by: "", kind: "spawn", ...spawn });
  }
};

const answered = ({ boundaries, events, pending }: Walking, entry: Entry): void => {
  const at = Json.at(entry.timestamp);
  if (!at) return;
  const result = blocksOf(entry).find((block) => block.type === "tool_result");
  if (!result) {
    const prompt = entry.isSidechain || entry.isMeta ? undefined : promptOf(entry);
    if (prompt) boundaries.push({ at, prompt });
    return;
  }
  const id = Json.text(result.tool_use_id) ?? "";
  const call = pending.get(id);
  pending.delete(id);
  if (!call) return;
  const failed = result.is_error === true;
  events.push(...eventsOf({ call, at, by: "", failed, cwd: Json.text(entry.cwd), result: entry.toolUseResult }));
};

const begin = (): Walking => ({ boundaries: [], events: [], pending: new Map(), spawns: new Map() });

const step = (walking: Walking, { text }: Row): void => {
  const entry = Json.recordOf(text);
  if (entry?.type === "assistant") called(walking, entry);
  else if (entry?.type === "user") answered(walking, entry);
};

const of = (path: string): Walked => {
  const walking = begin();
  for (const row of ReadOn.rows({ path, from: 0 })) step(walking, row);
  return walking;
};

// Whole files and long commands would stay in memory, and which files were touched needs neither.
const lighten = ({ events }: Walking, from: number): void => {
  for (const event of events.slice(from)) {
    if (event.kind === "touch") event.touch = pick(event.touch, ["at", "by", "created", "kind", "path"]);
    if (event.kind === "ran") event.ran = { command: "" };
  }
};

/** The same walk without what files held or commands said, read on from where it stopped. */
const touched: (path: string) => Walked = ReadOn.keep<Walking>({
  begin,
  most: WALKS_KEPT,
  take: (walking, row) => {
    const from = walking.events.length;
    step(walking, row);
    lighten(walking, from);
  },
});

export const Walk = { of, touched };
