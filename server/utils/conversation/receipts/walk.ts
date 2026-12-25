import { Json } from "../../../../lib/json.ts";
import { isObject } from "../../../../lib/text.ts";
import { Reminder } from "../../../../shared/utils/conversation/reminder.ts";
import { readRecords } from "../list/transcripts.ts";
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
  by: string;
  pending: Map<string, ToolCall>;
}

const PROMPT_CHARS = 400;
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
const called = ({ by, events, pending, spawns }: Walking, entry: Entry): void => {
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
    if (at) events.push({ at, by, kind: "spawn", ...spawn });
  }
};

// Only the session's own file opens turns, so an agent's prompt is no boundary.
const answered = ({ boundaries, by, events, pending }: Walking, entry: Entry): void => {
  const at = Json.at(entry.timestamp);
  if (!at) return;
  const result = blocksOf(entry).find((block) => block.type === "tool_result");
  if (!result) {
    const prompt = by || entry.isSidechain || entry.isMeta ? undefined : promptOf(entry);
    if (prompt) boundaries.push({ at, prompt });
    return;
  }
  const id = Json.text(result.tool_use_id) ?? "";
  const call = pending.get(id);
  pending.delete(id);
  if (!call) return;
  const failed = result.is_error === true;
  events.push(...eventsOf({ call, at, by, failed, cwd: Json.text(entry.cwd), result: entry.toolUseResult }));
};

/** Where one transcript's turns begin and what was done in them, `by` naming the agent it belongs to. */
export const walk = (path: string, by = ""): Walked => {
  const walking: Walking = { boundaries: [], by, events: [], pending: new Map(), spawns: new Map() };
  for (const entry of readRecords({ path, from: "head", bytes: Number.MAX_SAFE_INTEGER })) {
    if (entry.type === "assistant") called(walking, entry);
    else if (entry.type === "user") answered(walking, entry);
  }
  return walking;
};
