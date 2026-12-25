import { setTimeout as sleep } from "node:timers/promises";
import { errorText } from "../../../lib/text.ts";
import type { Seat } from "../../../shared/types/conversation/status.ts";
import type { VoicePick } from "../../../shared/utils/project/index.ts";
import { Moves } from "../conversation/list/move.ts";
import { People } from "../person/people.ts";
import { SeatFiles } from "../team/seat-file.ts";
import { Seating } from "../team/seating.ts";
import { Drafter, type Drafted } from "./drafter.ts";
import { Traits, type Mix } from "./traits.ts";
import { Voice } from "./voice.ts";

type Drafting = Promise<Drafted | undefined>;

const drawing = new Set<Mix>();
const held = new Map<string, Promise<string | undefined>>();
let queued: Promise<unknown> = Promise.resolve();

const vibesOf = (project?: string): string[] => {
  const seats = Seating.all();
  return People.all().flatMap(({ key, vibe }) => (vibe && seats.get(key)?.project === project ? [vibe] : []));
};

// Started before the conversation has a key, so a spawn drafts while claude --bg starts and never waits on it.
const begin = (seat: Seat, voice?: VoicePick): Drafting => {
  if (voice) return Promise.resolve(Voice.of(voice));
  const role = seat.role === "OA" ? undefined : SeatFiles.of(seat);
  if (!role) return Promise.resolve(undefined);
  const mix = Traits.draw([...drawing]);
  drawing.add(mix);
  return Drafter.draft({ role, mix, vibes: vibesOf(seat.project) })
    .catch((error: unknown) => {
      console.error(
        `[personality] no draft for ${seat.role ?? "a conversation"} in ${seat.project}: ${errorText(error)}`,
      );
      return undefined;
    })
    .finally(() => drawing.delete(mix));
};

const land = async (key: string, drafting: Drafting): Promise<string | undefined> => {
  const drafted = await drafting;
  if (!drafted) return undefined;
  People.mint(key);
  const person = People.of(key);
  if (!person) return undefined;
  return person.personality ?? People.soul({ key, ...drafted }).now;
};

const hold = (given: string, drafting: Drafting): void => {
  const key = Moves.latest(given);
  const landing = land(key, drafting).catch((error: unknown) => {
    console.error(`[personality] the draft for ${key} did not land: ${errorText(error)}`);
    return undefined;
  });
  held.set(key, landing);
  void landing.finally(() => held.get(key) === landing && held.delete(key));
};

const after = async (before: Promise<unknown>, seat: Seat): Drafting => {
  await before;
  return begin(seat);
};

// One at a time, because a run of resumes would otherwise start a model call for every agent at once.
const ensure = (key: string): void => {
  const seat = Seating.of(key);
  if (!seat?.role) return;
  const drafting = after(queued, seat);
  queued = drafting;
  hold(key, drafting);
};

// With no personality and none in flight it starts one, which is how a failed or missing draft reaches the next session.
const awaitOf = async (given: string, ms: number): Promise<string | undefined> => {
  const key = Moves.latest(given);
  if (!held.has(key) && !People.of(key)?.personality) ensure(key);
  const landing = held.get(key);
  if (!landing) return People.of(key)?.personality;
  return Promise.race([landing, sleep(ms, undefined, { ref: false })]);
};

export const Personality = { awaitOf, begin, hold };
