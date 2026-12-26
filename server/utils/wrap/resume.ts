import z from "zod";
import { SidecarConfig } from "../../../lib/config.ts";
import { Pace } from "../../../lib/pace.ts";
import type { StoppedCause } from "../../../shared/types/conversation/stopped.ts";
import { Documents } from "../../db/documents.ts";
import { Stopped } from "../conversation/turn/stopped.ts";
import { deliver } from "../conversation/reach/inbox.ts";
import { WrapBook } from "./book.ts";
import { TightLimits } from "./limit.ts";

type Passing = Extract<StoppedCause, "connection" | "limit">;

interface Cause {
  why: string;
  /** Whether what stopped an agent at a moment is over. */
  isOver: (at: number) => Promise<boolean> | boolean;
}

const KIND = "resume-once";
const API = "https://api.anthropic.com";
const REACH_MS = 5000;
const APART_MS = 10 * 60_000;
const GO_ON = "Go on from where you stopped, and first check whether someone else did it meanwhile.";

/** The stop that the user wants an agent to go on after. */
const Once = z.object({ at: z.number() });

const tries = Pace.tries(APART_MS);
const reached = Pace.kept<Promise<boolean>>(REACH_MS);

const reach = async (): Promise<boolean> =>
  !!(await fetch(API, { method: "HEAD", signal: AbortSignal.timeout(REACH_MS) }).catch(() => undefined));

/** Whether Claude answers from this Mac. */
const isOnline = (): Promise<boolean> => reached.of(API, reach);

const CAUSES: Record<Passing, Cause> = {
  connection: { why: "The connection was lost while you worked, and it is back.", isOver: isOnline },
  limit: { why: "The plan's limit had stopped you, and it started again.", isOver: TightLimits.isBackSince },
};

const halted = (): { at: number; cause: Passing; key: string }[] =>
  (["limit", "connection"] as const).flatMap((cause) => Stopped.list(cause).map(({ at, key }) => ({ at, cause, key })));

const isOn = (): boolean => SidecarConfig.read().resumesAgents ?? false;

/** Whether agents go on by themselves from now on, whoever sleeps already included. */
const set = (isResumed: boolean): void => {
  SidecarConfig.write({ resumesAgents: isResumed });
  for (const { key, value } of WrapBook.all()) WrapBook.put(key, { ...value, isResumed });
};

/** Has agents that stopped halfway go on after this stop alone. */
const once = (keys: string[]): void => {
  for (const { at, key } of halted()) if (keys.includes(key)) Documents.put({ kind: KIND, key, value: { at } });
};

const goOn = async (key: string, why: string): Promise<void> => {
  const sent = await deliver({ key, text: `${why} ${GO_ON}` });
  if (!sent.delivered) console.error(`[wrap-up] could not have ${key} go on: ${sent.reason}`);
};

/** Has whoever a limit or a lost connection stopped halfway go on once that is over, where the user wants it. */
const stopped = async (): Promise<void> => {
  const asked = new Map(Documents.all(KIND, Once).map(({ key, value }) => [key, value.at]));
  const isAlways = isOn();
  if (!isAlways && !asked.size) return;
  const waiting = halted();
  const latest = new Map(waiting.map(({ at, key }) => [key, at]));
  for (const [key, at] of asked) if (latest.get(key) !== at) Documents.drop(KIND, key);
  for (const { at, cause, key } of waiting) {
    const { isOver, why } = CAUSES[cause];
    if ((isAlways || asked.get(key) === at) && (await isOver(at))) await tries.run(key, () => goOn(key, why));
  }
};

export const Resuming = { goOn, isOn, isOnline, once, set, stopped };
