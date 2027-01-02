import { setTimeout as sleep } from "node:timers/promises";
import { errorText } from "../../../lib/text.ts";
import type { Seat } from "../../../shared/types/conversation/status.ts";
import type { PersonalityForm, PersonalityOwn } from "../../../shared/utils/personality.ts";
import type { VoicePick } from "../../../shared/utils/project/index.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { Moves } from "../conversation/list/move.ts";
import { People } from "../person/people.ts";
import { SeatFiles } from "../team/seat-file.ts";
import { Seating } from "../team/seating.ts";
import { Drafter, type DraftAsk } from "./drafter.ts";
import { Forms } from "./forms.ts";
import { Traits, type Mix } from "./traits.ts";
import { Voice } from "./voice.ts";

type Drafting = Promise<PersonalityOwn | undefined>;

export interface Beginning {
  seat: Seat;
  voice?: VoicePick;
  was?: string;
}

const drawing = new Set<Mix>();
const held = new Map<string, Drafting>();
let queued: Promise<unknown> = Promise.resolve();

// Nobody asked this one for no filter, so it never draws that by chance.
const fresh = async (ask: DraftAsk): Promise<PersonalityForm> => {
  const form = await Drafter.draft(ask);
  return form.savage === "unfiltered" ? { ...form, savage: "roasts" } : form;
};

const drafted = (seat: Seat, drafting: Promise<PersonalityOwn>): Drafting =>
  drafting.catch((error: unknown) => {
    console.error(`[personality] no draft for ${seat.role} in ${seat.project}: ${errorText(error)}`);
    return undefined;
  });

// Started before the conversation has a key, so a spawn drafts while claude --bg starts and never waits on it.
const begin = ({ seat, voice, was }: Beginning): Drafting => {
  if (voice) return Voice.of(voice);
  const role = seat.role === "OA" ? undefined : SeatFiles.of(seat);
  if (!role) return Promise.resolve(undefined);
  const lead = Forms.aboveOf(seat);
  if (was && !lead) return drafted(seat, Drafter.draft({ role, was, others: [] }));
  const mix = Traits.draw([...drawing]);
  drawing.add(mix);
  const drafting = lead
    ? Drafter.twist({ role, lead, mix })
    : fresh({ role, mix, others: Forms.soundsIn(seat.project) });
  return drafted(seat, drafting).finally(() => drawing.delete(mix));
};

const land = async (key: string, drafting: Drafting): Drafting => {
  const lines = await drafting;
  if (!lines) return undefined;
  People.mint(key);
  const held = People.of(key)?.lines;
  if (!held) People.shape({ key, lines });
  return held ?? lines;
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

const after = async (before: Promise<unknown>, next: Beginning): Drafting => {
  await before;
  return begin(next);
};

// One at a time, because a run of resumes would otherwise start a model call for every agent at once.
const ensure = (key: string): void => {
  const seat = Seating.of(key);
  if (!seat) return;
  const drafting = after(queued, { seat, ...filled({ was: People.of(key)?.was }) });
  queued = drafting;
  hold(key, drafting);
};

const awaitOf = async (given: string, ms: number): Drafting => {
  const key = Moves.latest(given);
  if (!held.has(key) && !People.of(key)?.lines) ensure(key);
  const landing = held.get(key);
  if (!landing) return People.of(key)?.lines;
  return Promise.race([landing, sleep(ms, undefined, { ref: false })]);
};

export const Personality = { awaitOf, begin, hold };
