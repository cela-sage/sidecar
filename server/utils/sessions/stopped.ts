import { statSync } from "node:fs";
import type { NotSent, StoppedResult, StoppedRow } from "../../../shared/types/stopped.ts";
import { TurnBus } from "./busy.ts";
import { conversationOf } from "./conversation.ts";
import { deliver, type DeliverOptions } from "./inbox.ts";
import { jobs, jobStateOf } from "./jobs.ts";
import { Presences } from "./presence.ts";
import { transcriptIndex } from "./transcripts.ts";

const TAIL_BYTES = 64 * 1024;
const WORD = "continue";
const TURN_MARKERS = new Set(["end", "stop", "drop"]);

const lastFault = (key: string): StoppedRow | undefined => {
  const ref = transcriptIndex().get(key);
  if (!ref) return undefined;
  const size = statSync(ref.path, { throwIfNoEntry: false })?.size ?? 0;
  const { turns } = conversationOf({ key, path: ref.path, since: Math.max(0, size - TAIL_BYTES) });
  const last = turns.findLast((turn) => !TURN_MARKERS.has(turn.kind ?? ""));
  return last?.kind === "fault" && last.fault?.cause === "connection"
    ? { key, at: last.at, words: last.fault.words }
    : undefined;
};

const check = (key: string): StoppedRow | Exclude<NotSent, "failed"> => {
  if (Presences.ofKey(key) !== "online") return "offline";
  if (TurnBus.snapshot()[key]?.doing) return "working";
  const job = jobs().find((one) => one.key === key);
  return (job && jobStateOf(job.job)?.state === "blocked" ? lastFault(key) : undefined) ?? "moved";
};

const list = (): StoppedRow[] =>
  jobs()
    .map(({ key }) => check(key))
    .filter((one): one is StoppedRow => typeof one !== "string")
    .toSorted((one, other) => other.at - one.at);

const press = (keys: string[], sending: Pick<DeliverOptions, "fromPlugin" | "isMarked">): Promise<StoppedResult[]> =>
  Promise.all(
    keys.map(async (key): Promise<StoppedResult> => {
      const found = check(key);
      if (typeof found === "string") return { key, isSent: false, why: found };
      const sent = await deliver({ key, text: WORD, canWake: false, ...sending });
      return sent.delivered ? { key, isSent: true } : { key, isSent: false, why: "failed" };
    }),
  );

export const Stopped = { list, press };
