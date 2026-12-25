import type { ClassicEventOf, EngineInterface, On } from "claude-code";

import { tellBroken } from "./broken";
import { holdRule } from "./compaction-rule";
import { type Forwarded, forward } from "./forward";
import { tell } from "./tell";

type Start = Pick<ClassicEventOf["classic.SessionStart"], "cwd" | "session_id" | "source">;

interface StartRules {
  texts: string[];
  seen: unknown;
}

// Waiting for a server that restarts spends the hook's own 10 s, and an answer may take 20 s while a new agent's personality is written.
const AT_START = { waitMs: 8000, answerMs: 25_000 };
// A prompt asks once, so it never waits on a server that is down.
const AT_PROMPT = { waitMs: 0, answerMs: 3000 };
const REPLAYS = new Set(["resume", "fork"]);

let owed: Start | undefined;
let rule: string | undefined;

export const isText = (value: unknown): value is string => typeof value === "string";

const rulesOf = (value: unknown): StartRules | undefined =>
  !!value && typeof value === "object" && "texts" in value && Array.isArray(value.texts) && "seen" in value
    ? { texts: value.texts.filter(isText), seen: value.seen }
    : undefined;

interface Ask extends Pick<Forwarded, "api" | "waitMs" | "answerMs"> {
  start: Start;
}

async function ask($: EngineInterface, { start, ...how }: Ask): Promise<string[] | undefined> {
  const { cwd, session_id: session, source } = start;
  const body = { cwd, session, source };
  const said = await forward($, { ...how, path: "start", body });
  const answer: unknown = JSON.parse(said ?? "null");
  const rules = rulesOf(answer);
  if (rules) await holdRule($, answer).catch(() => undefined);
  if (rules) void tell($, { api: how.api, path: "seat-file", body: { seen: rules.seen } }).catch(() => undefined);
  return rules?.texts;
}

/** The rules a conversation started without, because Sidecar did not answer then. */
export async function owedRules($: EngineInterface, api: string): Promise<string[]> {
  if (!owed) return [];
  const texts = await ask($, { api, start: owed, ...AT_PROMPT });
  if (texts) owed = undefined;
  return (texts ?? []).filter((text) => text !== rule);
}

/** Tells a conversation the rules on its path as it starts, with Sidecar's own rule from the plugin when the server is down. */
export const registerStart = (on: On, api: string): void => {
  on("classic.SessionStart", async ($, e, next) => {
    const answer = await next(e);
    const texts = await ask($, { api, start: e, ...AT_START }).catch(() => undefined);
    owed = texts ? undefined : e;
    rule = texts || REPLAYS.has(e.source) ? undefined : await $.fs.read(`${$.plugin.root}/rules/sidecar.md`);
    return { ...answer, additionalContext: [...(answer.additionalContext ?? []), ...(texts ?? [rule].filter(isText))] };
  }).catch(($, _e, next) => tellBroken($, { api, hook: "classic.SessionStart", next }));
};
