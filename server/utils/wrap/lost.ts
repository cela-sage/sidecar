import { setTimeout as rest } from "node:timers/promises";
import { uniq } from "es-toolkit";
import z from "zod";
import type { LiveSession } from "../../../shared/types/conversation/status.ts";
import { does } from "../../../shared/utils/text.ts";
import { liveSessions } from "../conversation/list/index.ts";
import { Stopped } from "../conversation/turn/stopped.ts";
import { EventSweep } from "../event/sweep.ts";
import type { IssueAnswer, IssueAnswered } from "../issue/answer.ts";
import { Issues, type IssueSpot } from "../issue/raise.ts";
import type { Scripting } from "../issue/script.ts";
import { namesOf } from "./names.ts";
import { Resuming } from "./resume.ts";
import { WrapSweep } from "./sweep.ts";

const LOST: IssueSpot = { kind: "offline", about: "connection" };
const LATER = "Resume when it's back";
const NOW = "Resume now";
const LEAVE = "Leave them";
const SETTLE_MS = 15_000;

const Known = z.object({
  keys: z.array(z.string()),
  /** Claude did not answer as the user was told, so its return is news too. */
  isOffline: z.boolean(),
  /** They go on by themselves, whether by the switch or by this answer. */
  isResumed: z.boolean(),
});
type Known = z.infer<typeof Known>;

const sessionsOf = (keys: string[]): LiveSession[] => liveSessions().filter(({ key }) => keys.includes(key));

const scriptOf = ({ isOffline, isResumed, keys }: Known): Pick<Scripting, "options" | "text"> => {
  const stopped = `so ${namesOf(sessionsOf(keys))} stopped halfway. Nothing is lost`;
  if (isResumed)
    return {
      text: `You're offline, ${stopped}, and Sidecar has them go on once you're back.`,
    };
  if (isOffline) return { text: `You're offline, ${stopped}.`, options: [LATER, LEAVE] };
  return { text: `The connection to Claude dropped for a moment, ${stopped}.`, options: [NOW, LEAVE] };
};

const raise = async (keys: string[]): Promise<void> => {
  const isOffline = !(await Resuming.isOnline());
  const isResumed = Resuming.isOn();
  if (isResumed && !isOffline) return;
  const facts = { keys, isOffline, isResumed };
  await Issues.raise({ ...LOST, facts, script: scriptOf(facts) });
};

const stoppedKeys = (): string[] => Stopped.list("connection").map(({ key }) => key);

const settle = async ({ isOffline, isResumed, keys }: Known): Promise<void> => {
  await Issues.over({ ...LOST, line: "Settled, nobody is stopped any more" });
  const back = sessionsOf(keys).filter(({ presence }) => presence === "online");
  if (!isOffline || !isResumed || !back.length) return;
  Issues.say({ text: `You're back online, and ${namesOf(back)} ${does(back.length, "is")} working again.` });
};

// Each agent gives up on a lost connection at its own moment, so it rests first and tells of them together.
const look = async (): Promise<void> => {
  const known = Issues.of({ ...LOST, schema: Known })?.facts;
  if (!known && stoppedKeys().length) await rest(SETTLE_MS);
  const keys = stoppedKeys();
  if (!keys.length) return known && settle(known);
  if (!known) return raise(keys);
  const isSame = keys.every((key) => known.keys.includes(key));
  if (isSame) return;
  if (known.isResumed) Resuming.once(keys);
  else if (!(await Issues.isWaiting(LOST))) {
    await Issues.over({ ...LOST, line: LEAVE });
    return raise(keys);
  }
  Issues.renew({ ...LOST, facts: { ...known, keys: uniq([...known.keys, ...keys]) } });
};

const answer = async ({ pick }: IssueAnswer): Promise<IssueAnswered> => {
  const known = Issues.of({ ...LOST, schema: Known })?.facts;
  if (known && pick !== LEAVE) {
    const keys = stoppedKeys();
    Resuming.once(keys);
    Issues.renew({ ...LOST, facts: { ...known, keys, isResumed: true } });
    WrapSweep.soon();
  }
  return { line: pick };
};

/** Has Chief of Staff say in one message whom a lost connection stopped halfway, in Sidecar's words since nobody can think without it, and say so again once they go on. */
const sweep = EventSweep.of({
  topics: ["conversation.changed"],
  run: look,
  failure: "[wrap-up] could not look at whom a lost connection stopped",
});

export const LostConnection = { answer, sweep };
