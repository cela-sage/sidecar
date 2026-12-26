import type { AgentDid, AgentFact } from "../../../shared/types/log.ts";
import type { Topics } from "../../../shared/types/events.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { Json } from "../../../lib/json.ts";
import { Log, LogCode } from "../../../lib/log/index.ts";
import { hasJob, jobStateOfKey } from "../conversation/list/jobs.ts";
import { Moves } from "../conversation/list/move.ts";
import { Seating } from "../team/seating.ts";
import { UsageStore } from "../usage/store.ts";

export interface StartedAgent extends Pick<AgentFact, "effort" | "model" | "role"> {
  by: string;
  key?: string;
  project?: string;
}

type Doing = Extract<AgentDid, "asking" | "compacting" | "idle" | "working">;

const ENDS_MS = 3000;
const ASKED_MS = 2 * 60_000;
// A model can be named by an address that holds an account's number, and only a plain name is kept.
const MODEL = /^[\w.[\]-]{1,60}$/;
const WORD = /^[a-z][a-z_-]{0,30}$/;

const doing = new Map<string, Doing>();
const stopped = new Map<string, number>();

const factsOf = (key: string): Pick<AgentFact, "context" | "model" | "role"> => {
  const role = Seating.of(key)?.role;
  const { breakdown, context } = UsageStore.held(key) ?? {};
  const model = breakdown?.model;
  return {
    ...filled({ role }),
    ...(model && MODEL.test(model) ? { model } : {}),
    ...(context?.percent ? { context: Math.round(context.percent) } : {}),
  };
};

/** Sidecar asked Claude Code for a new conversation, and with no key it did not start. */
const started = ({ by, effort, key, model, project, role }: StartedAgent): void =>
  Log.note({
    kind: "agent",
    did: key ? "started" : "failed",
    by: by === "YOU" ? "you" : "agent",
    ...filled({ key, role }),
    ...(model && MODEL.test(model) ? { model } : {}),
    ...(effort && WORD.test(effort) ? { effort } : {}),
    ...(project ? { project: LogCode.of(project) } : {}),
  });

const woke = (key: string, ms: number): void =>
  Log.note({ kind: "agent", did: "woke", key, ms: Math.round(ms), ...factsOf(key) });

const home = (key: string): void => Log.note({ kind: "agent", did: "home", key });

const doingOf = ({ asking, compacting, doing: isDoing }: Topics["conversation.changed"]): Doing => {
  if (asking) return "asking";
  if (compacting) return "compacting";
  return isDoing ? "working" : "idle";
};

/** Told each time a conversation changes, and noted only when it starts on something else. What it did last says how it ended. */
const changed = (now: Topics["conversation.changed"]): void => {
  const { key, presence } = now;
  if (presence === "offline") return;
  const did = doingOf(now);
  if (did === (doing.get(key) ?? "idle")) return;
  doing.set(key, did);
  Log.note({ kind: "agent", did, key, ...factsOf(key) });
};

const moved = ({ from, to }: Topics["session.moved"]): void => {
  doing.delete(from);
  Log.note({ kind: "agent", did: "moved", key: to, was: from });
};

/** Sidecar is about to stop it, so its end is no crash. */
const stopping = (key: string): void => void stopped.set(key, Date.now());

const ended = (key: string): void => {
  const last = doing.get(key);
  doing.delete(key);
  const isAsked = Moves.before(Moves.latest(key)).some((one) => Date.now() - (stopped.get(one) ?? 0) < ASKED_MS);
  const state = Json.text(jobStateOfKey(key)?.state);
  const isCrash = !isAsked && !!last && last !== "idle" && state !== "stopped" && hasJob(key);
  Log.note({
    kind: "agent",
    did: isCrash ? "crashed" : "ended",
    key,
    ...factsOf(key),
    ...(state && WORD.test(state) ? { state } : {}),
  });
};

/** Its process is gone. Claude Code writes what became of the job a moment later. */
const gone = (key: string): void => void setTimeout(ended, ENDS_MS, key).unref();

export const AgentLog = { changed, gone, home, moved, started, stopping, woke };
