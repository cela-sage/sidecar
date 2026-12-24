import type { ClassicEventOf, EngineInterface, On } from "claude-code";

import { forward } from "./forward";
import { tell } from "./tell";

type Start = Pick<ClassicEventOf["classic.SessionStart"], "cwd" | "session_id" | "source">;

interface StartRules {
  texts: string[];
  seen: unknown;
}

// Waiting for a server that restarts spends the hook's own 10 s, and an answer may take 20 s while a new agent's personality is written.
const RESTART_MS = 8000;
const ANSWER_MS = 25_000;
const REPLAYS = new Set(["resume", "fork"]);

let owed: Start | undefined;
let rule: string | undefined;

const isText = (value: unknown): value is string => typeof value === "string";

const rulesOf = (value: unknown): StartRules | undefined =>
  !!value && typeof value === "object" && "texts" in value && Array.isArray(value.texts) && "seen" in value
    ? { texts: value.texts.filter(isText), seen: value.seen }
    : undefined;

async function ask($: EngineInterface, { api, start }: { api: string; start: Start }): Promise<string[] | undefined> {
  const { cwd, session_id: session, source } = start;
  const body = { cwd, session, source };
  const said = await forward($, { api, path: "start", body, waitMs: RESTART_MS, answerMs: ANSWER_MS });
  const rules = rulesOf(JSON.parse(said ?? "null"));
  if (rules) void tell($, { api, path: "seat-file", body: { seen: rules.seen } }).catch(() => undefined);
  return rules?.texts;
}

/** The rules a conversation started without, because Sidecar did not answer then. */
export async function owedRules($: EngineInterface, api: string): Promise<string[]> {
  if (!owed) return [];
  const texts = await ask($, { api, start: owed });
  if (texts) owed = undefined;
  return (texts ?? []).filter((text) => text !== rule);
}

/** Tells a conversation the rules on its path as it starts, with Sidecar's own rule from the plugin when the server is down. */
export const registerStart = (on: On, api: string): void => {
  on("classic.SessionStart", async ($, e, next) => {
    const answer = await next(e);
    const texts = await ask($, { api, start: e }).catch(() => undefined);
    owed = texts ? undefined : e;
    rule = texts || REPLAYS.has(e.source) ? undefined : await $.fs.read(`${$.plugin.root}/rules/sidecar.md`);
    return { ...answer, additionalContext: [...(answer.additionalContext ?? []), ...(texts ?? [rule].filter(isText))] };
  });
};
