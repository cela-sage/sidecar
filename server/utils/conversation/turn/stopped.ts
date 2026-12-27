import { statSync } from "node:fs";
import type { Presence } from "../../../../shared/types/conversation/status.ts";
import type {
  NotSent,
  StoppedCause,
  StoppedResult,
  StoppedRow,
} from "../../../../shared/types/conversation/stopped.ts";
import type { Busy } from "../../../../shared/utils/conversation/busy.ts";
import { TurnBus } from "./bus.ts";
import { conversationOf, type ConversationTurn } from "./chat.ts";
import { LiveTurns } from "./live.ts";
import { deliver, type DeliverOptions } from "../reach/inbox.ts";
import { jobs, jobStateOf, type JobEntry } from "../list/jobs.ts";
import { Presences } from "../list/presence.ts";
import { transcriptOf } from "../list/transcripts.ts";
import { Seating } from "../../team/seating.ts";

const TAIL_BYTES = 64 * 1024;
const WORD = "continue";
const TURN_MARKERS = new Set(["end", "stop", "drop"]);

const lastIn = (turns: ConversationTurn[]): ConversationTurn | undefined =>
  turns.findLast((turn) => !TURN_MARKERS.has(turn.kind ?? ""));

const lastSaved = (key: string): ConversationTurn | undefined => {
  const ref = transcriptOf(key);
  if (!ref) return undefined;
  const size = statSync(ref.path, { throwIfNoEntry: false })?.size ?? 0;
  return lastIn(conversationOf({ key, path: ref.path, since: Math.max(0, size - TAIL_BYTES) }).turns);
};

const lastFault = (key: string, cause: StoppedCause): StoppedRow | undefined => {
  const last = lastIn(LiveTurns.recent(key)) ?? lastSaved(key);
  return last?.kind === "fault" && last.fault?.cause === cause
    ? { key, at: last.at, words: last.fault.words }
    : undefined;
};

interface Seen {
  cause: StoppedCause;
  presenceOf: (key: string) => Presence;
  turns: Record<string, Busy>;
  jobsByKey: Map<string, JobEntry>;
}

const seen = (cause: StoppedCause): Seen => ({
  cause,
  presenceOf: Presences.snapshot(),
  turns: TurnBus.snapshot(),
  jobsByKey: new Map(
    jobs()
      .toReversed()
      .map((job) => [job.key, job]),
  ),
});

const check = (key: string, { cause, presenceOf, turns, jobsByKey }: Seen): StoppedRow | Exclude<NotSent, "failed"> => {
  if (presenceOf(key) !== "online") return "offline";
  if (turns[key]?.doing) return "working";
  const job = jobsByKey.get(key);
  return (job && jobStateOf(job.job)?.state === "blocked" ? lastFault(key, cause) : undefined) ?? "moved";
};

const list = (cause: StoppedCause): StoppedRow[] => {
  const now = seen(cause);
  const seats = Seating.all();
  return jobs()
    .filter(({ key }) => seats.has(key))
    .map(({ key }) => check(key, now))
    .filter((one): one is StoppedRow => typeof one !== "string")
    .toSorted((one, other) => other.at - one.at);
};

const press = (keys: string[], sending: Pick<DeliverOptions, "fromPlugin" | "isMarked">): Promise<StoppedResult[]> => {
  const now = seen("connection");
  return Promise.all(
    keys.map(async (key): Promise<StoppedResult> => {
      const found = check(key, now);
      if (typeof found === "string") return { key, isSent: false, why: found };
      const sent = await deliver({ key, text: WORD, canWake: false, ...sending });
      return sent.delivered ? { key, isSent: true } : { key, isSent: false, why: "failed" };
    }),
  );
};

export const Stopped = { list, press };
