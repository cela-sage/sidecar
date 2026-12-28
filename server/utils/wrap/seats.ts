import { sortBy, uniqBy } from "es-toolkit";
import { SidecarConfig } from "../../../lib/config.ts";
import { Refusal } from "../../../lib/refusal.ts";
import type { LiveSession } from "../../../shared/types/conversation/status.ts";
import { Role } from "../../../shared/types/workstream/state.ts";
import type { WrapSeat, WrapView } from "../../../shared/types/wrap.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { Seated } from "../../../shared/utils/seated.ts";
import { andList } from "../../../shared/utils/text.ts";
import { When } from "../../../shared/utils/when.ts";
import { liveSessions } from "../conversation/list/index.ts";
import { Presences } from "../conversation/list/presence.ts";
import { entryOf } from "../conversation/list/registry.ts";
import { Lifecycle } from "../conversation/process/lifecycle.ts";
import { deliver } from "../conversation/reach/inbox.ts";
import { isIdle } from "../conversation/turn/idle.ts";
import { Stopped } from "../conversation/turn/stopped.ts";
import { WrapBook, type Wrapping } from "./book.ts";
import { TightLimits } from "./limit.ts";
import { namesOf } from "./names.ts";
import { Resuming } from "./resume.ts";

const LULL_MS = 30_000;
const WOKEN = "The plan's limit started again, so you are awake.";

const lastWords = (isResumed: boolean): string => {
  const user = SidecarConfig.user();
  const asks = TightLimits.fullest() ? `The plan is nearly used up, so ${user} asks` : `${user} asks`;
  const after = isResumed ? " and wakes you once the limit starts again" : ", and a message wakes you later";
  return `${asks} you to wrap up. Finish the step you are on, start nothing new and save your work. End the turn with one line on where you stopped, so that you can go on from there. Sidecar puts you to sleep when this turn ends${after}.`;
};

// An agent rests for a moment between two turns, so a question that names one keeps the name through it.
const isBetweenTurns = (key: string): boolean => Date.now() - (entryOf(key)?.statusUpdatedAt ?? 0) < LULL_MS;

const working = (named: string[] = []): LiveSession[] => {
  const busy = liveSessions({ scope: "live" }).flatMap((session) => {
    const { role } = session.seat;
    const isBusy = !isIdle(session) || (named.includes(session.key) && isBetweenTurns(session.key));
    const isAtWork = session.presence === "online" && role !== "EA" && isBusy;
    return isAtWork ? [{ place: Role.indexOf(role), session }] : [];
  });
  return sortBy(busy, ["place", ({ session }) => session.key]).map(({ session }) => session);
};

const view = (): WrapView => {
  const book = WrapBook.all();
  const asked = new Set(book.map(({ key }) => key));
  const atWork = TightLimits.fullest() ? working() : [];
  const busy = atWork.map(({ key }): WrapSeat => ({ key, state: asked.has(key) ? "finishing" : "working" }));
  const stopped = TightLimits.out() ? Stopped.list("limit") : [];
  const wakes = book.flatMap(({ value: { back, isResumed } }) => (isResumed && back ? [back] : []));
  const seats = [
    ...busy,
    ...stopped.map(({ key }): WrapSeat => ({ key, state: "stopped" })),
    ...book.map(({ key, value }): WrapSeat => ({ key, state: value.isAsleep ? "asleep" : "finishing" })),
  ];
  return {
    seats: uniqBy(seats, ({ key }) => key),
    ...filled({ back: TightLimits.next() ?? wakes.toSorted((one, other) => one - other)[0] }),
    isResuming: book.length ? book.some(({ value }) => value.isResumed) : Resuming.isOn(),
  };
};

const wakes = (): number[] =>
  WrapBook.all()
    .flatMap(({ value: { back, isAsleep, isResumed } }) => (isAsleep && isResumed && back ? [back] : []))
    .toSorted((one, other) => one - other);

const ask = async (sessions: LiveSession[], isWoken: boolean): Promise<string> => {
  const back = TightLimits.next() ?? (isWoken ? TightLimits.soonest() : undefined);
  const isResumed = isWoken && !!back;
  const text = lastWords(isResumed);
  const missed: string[] = [];
  for (const session of sessions) {
    const { key } = session;
    const sent = await deliver({ key, text, canWake: false });
    if (sent.delivered) WrapBook.put(key, { askedAt: Date.now(), ...filled({ back, isResumed }) });
    else missed.push(Seated.nameOf(session));
  }
  if (missed.length) throw new Refusal(`${andList(missed)} did not get it`);
  const after = isResumed
    ? `, and Sidecar wakes them at ${When.coming(back)}`
    : " and stays asleep until someone writes to it";
  return `Sidecar asked ${namesOf(sessions)} to finish the step they are on. Each goes to sleep once done${after}.`;
};

const slept = (key: string, wrapping: Wrapping): void => {
  if (wrapping.back) WrapBook.put(key, { ...wrapping, isAsleep: true });
  else WrapBook.drop(key);
};

const wake = async (key: string, { isResumed }: Wrapping): Promise<void> => {
  WrapBook.drop(key);
  if (isResumed && Presences.ofKey(key) === "offline") await Resuming.goOn(key, WOKEN);
};

const settle = async (key: string, wrapping: Wrapping): Promise<void> => {
  const { back = Infinity, isAsleep } = wrapping;
  const out = TightLimits.out();
  if (back <= Date.now()) return out ? WrapBook.put(key, { ...wrapping, back: out.back }) : wake(key, wrapping);
  const isGone = Presences.ofKey(key) === "offline";
  if (isAsleep) return isGone ? undefined : void WrapBook.drop(key);
  if (isGone) return slept(key, wrapping);
  const session = liveSessions({ key }).find((one) => one.key === key);
  if (!session || !isIdle(session)) return;
  const { presence } = await Lifecycle.kill(key);
  if (presence === "offline") slept(key, wrapping);
};

const settleAll = async (): Promise<void> => {
  for (const { key, value } of WrapBook.all())
    await settle(key, value).catch((error: unknown) => console.error(`[wrap-up] could not settle ${key}`, error));
};

export const WrapSeats = { ask, settleAll, view, wakes, working };
