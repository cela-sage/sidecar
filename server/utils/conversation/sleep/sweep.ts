import { Env } from "../../../../lib/env.ts";
import { Pace } from "../../../../lib/pace.ts";
import type { SidecarEvent } from "../../../../shared/types/events.ts";
import { When } from "../../../../shared/utils/when.ts";
import * as Events from "../../../db/events.ts";
import { ClaudeBook } from "../../claude/book.ts";
import { Alarms } from "../../event/alarm.ts";
import { EventSweep } from "../../event/sweep.ts";
import { AgentLog } from "../../log/index.ts";
import { OpenQuestions } from "../../question/open.ts";
import { ShellRuns } from "../../shell/runs.ts";
import { Seats } from "../../team/seats.ts";
import { liveSessions, onlineKeys, sessionOf } from "../list/index.ts";
import { heldJobOf } from "../list/jobs.ts";
import { Moves } from "../list/move.ts";
import { Presences } from "../list/presence.ts";
import { isAttached } from "./attached.ts";
import { Background } from "../process/background.ts";
import { Lifecycle } from "../process/lifecycle.ts";
import { Naps } from "./naps.ts";
import { Wakeups } from "./wakeups.ts";
import { Arrivals } from "../reach/arrival.ts";
import { Compaction } from "../compact/compaction.ts";
import { Drafts } from "./draft.ts";
import { isResting } from "../turn/idle.ts";
import { LiveTurns } from "../turn/live.ts";
import { Stopped } from "../turn/stopped.ts";

interface Quiet {
  since: number;
  isCompacted?: true;
  stays?: string;
}

const TOPIC = "conversation.quiet";
const WARM_MS = 8 * 60_000;

const quiets = new Map<string, Quiet>();
const looking = Pace.shared();
let openedAt = Date.now();

const quietFrom = (key: string, since: number): void => {
  quiets.set(key, { since });
  Alarms.set({ topic: TOPIC, key, data: { key, since }, at: since + Env.context.coldMs });
};

const stir = (key: string): void => {
  quiets.delete(key);
  Alarms.clear({ topic: TOPIC, key });
};

const isDue = ({ since }: Quiet): boolean => Date.now() - since >= Env.context.coldMs;

// The prompt cache lasts an hour, and past it a compaction reads the whole conversation at full price, as the next turn would.
const isCold = ({ since }: Quiet): boolean => Date.now() - since > Env.context.coldMs + WARM_MS;

const isRunningIn = (key: string): boolean =>
  ShellRuns.of(key).some(({ state }) => state === "running" || state === "landing");

// Sidecar or a press has it go on once that is over, and only while it is awake.
const isHalted = (key: string): boolean =>
  (["connection", "limit", "login"] as const).some((cause) => Stopped.list(cause).some((one) => one.key === key));

// Sidecar itself holds a `wait` and a routine and wakes their agent, so neither keeps it awake. What reads a transcript comes last.
const STAYS: [why: string, is: (key: string) => boolean][] = [
  ["something still runs in it", Background.isBusy],
  ["a command still runs for it", isRunningIn],
  ["it asks the user something", (key) => OpenQuestions.open().some((one) => one.key === key)],
  ["its chat is open", (key) => LiveTurns.watched().some((one) => Moves.latest(one) === key)],
  ["its chat holds a draft", Drafts.has],
  ["it stopped halfway and can go on", isHalted],
  ["a wakeup is set in it", Wakeups.isOpen],
];

const staysFor = async (key: string): Promise<string | undefined> =>
  STAYS.find(([, is]) => is(key))?.[0] ?? ((await isAttached(key)) ? "a terminal holds it open" : undefined);

const stay = (key: string, { quiet, why }: { quiet: Quiet; why: string }): void => {
  if (quiet.stays !== why) console.info(`[sleep] ${key} stays awake, since ${why}`);
  quiet.stays = why;
};

const fallAsleep = async (key: string, { since }: Quiet): Promise<void> => {
  await Naps.during(key, () => Lifecycle.stopped(key));
  AgentLog.slept(key);
  console.info(`[sleep] ${key} went to sleep, quiet for ${When.elapsed(Date.now() - since)}`);
};

// Only a background job comes back on its key, and a conversation in the user's own terminal is theirs to close.
const canSleep = (key: string): boolean => {
  const session = sessionOf(key, "live");
  return !!session && isResting(session) && !!heldJobOf(key)?.background && !ClaudeBook.isAway(key);
};

// Nothing is awaited between the last look and the sleep, so words that arrive show there or wait until it is asleep.
const look = async (key: string, quiet: Quiet): Promise<void> => {
  if (!canSleep(key)) return;
  if (!quiet.isCompacted && !isCold(quiet)) {
    quiet.isCompacted = true;
    await Compaction.shorten({ key, above: Seats.quietLineOf(key), why: "before its cache goes cold" });
  }
  const why = await staysFor(key);
  if (why) return stay(key, { quiet, why });
  if (quiets.get(key) !== quiet || !canSleep(key)) return;
  const wroteAt = Arrivals.lastAt(key);
  if (wroteAt > quiet.since) return quietFrom(key, wroteAt);
  await fallAsleep(key, quiet);
};

const lookSafely = (key: string, quiet: Quiet): Promise<void> =>
  look(key, quiet).catch((error: unknown) => {
    console.error(`[sleep] could not put ${key} to sleep`, error);
    quietFrom(key, Date.now());
  });

const lookAll = async (): Promise<void> => {
  const due = [...quiets].filter(([, quiet]) => isDue(quiet));
  if (!due.length || Date.now() - openedAt < Env.context.openedMs) return;
  const online = onlineKeys();
  for (const [key, quiet] of due) {
    if (online.has(key)) void looking(key, () => lookSafely(key, quiet));
    else stir(key);
  }
};

const sweep = EventSweep.of({
  topics: [TOPIC],
  run: lookAll,
  failure: "[sleep] could not look at who is quiet",
});

const heard = (landed: SidecarEvent[]): void => {
  for (const { topic, data } of landed) {
    if (topic !== "conversation.changed") continue;
    const { asking, compacting, doing, key, presence } = data;
    if (Naps.has(key) && !Naps.isFalling(key) && Presences.ofKey(key) === "online") Naps.over(key);
    const isInTurn = asking || (doing && !compacting);
    if (presence === "offline" || isInTurn || Moves.latest(key) !== key) stir(key);
    else if (!doing && !quiets.has(key)) quietFrom(key, Date.now());
  }
};

// A server that just started heard no turn end, so each conversation counts as quiet since it last wrote.
const start = (): (() => void) => {
  openedAt = Date.now();
  const unfollow = Events.follow(["conversation.changed"], heard);
  for (const { key, presence, lastActive } of liveSessions({ scope: "live" }))
    if (presence === "online") quietFrom(key, lastActive ?? openedAt);
  const stop = sweep.start();
  return () => {
    unfollow();
    stop();
  };
};

/** Puts an agent to sleep once it has been quiet for 50 minutes, and compacts a long one first while its cache holds. */
export const QuietSleep = { start };
