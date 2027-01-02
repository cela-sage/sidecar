import { pick } from "es-toolkit";
import z from "zod";
import { Refusal } from "../../../lib/refusal.ts";
import type { Seat } from "../../../shared/types/conversation/status.ts";
import type { Renamed, Role } from "../../../shared/types/workstream/state.ts";
import { lastWithin, mintId, plural } from "../../../shared/utils/text.ts";
import { Documents } from "../../db/documents.ts";
import * as Events from "../../db/events.ts";
import { Moves } from "../conversation/list/move.ts";
import { type DomainCarry, Seating } from "../team/seating.ts";
import { Hand } from "./hand.ts";

const KIND = "choice";
const ID_CHARS = 12;
const TOLD_CHARS = 6000;
const HEAD_CHARS = 400;

const Place = Seating.Held.pick({ role: true, project: true, domain: true, team: true });
const Stored = Place.extend({
  text: z.string(),
  by: z.string(),
  at: z.string(),
  hand: Hand.Shape.optional(),
  gone: z.object({ at: z.string(), reason: z.string() }).optional(),
});
type Stored = z.infer<typeof Stored>;

export interface Choice extends Omit<Stored, "gone"> {
  id: string;
}

export interface ChoicesAdded {
  key: string;
  seat: Seat;
  lines: string[];
}

export interface ChoicesAmended {
  key: string;
  seat: Seat;
  changes: { id: string; text?: string }[];
}

export interface ChoiceDropped {
  seat?: Seat;
  n: number;
  reason: string;
}

// A choice belongs to the place a lead sits at, so whoever leads there next starts with it.
const PLACES: Partial<Record<Role, ("domain" | "project" | "team")[]>> = {
  EA: [],
  PL: ["project"],
  DL: ["project", "domain"],
  AL: ["team"],
};

const HEAD = `What was chosen in this seat, by you and by who sat here before you, oldest first. Where two disagree the later one counts. When the user says one is wrong, take it out with your \`forget\` tool and \`isChoice\`.`;

const all = (): Choice[] =>
  Documents.all(KIND, Stored)
    .flatMap(({ key: id, value: { gone, ...choice } }) => (gone ? [] : [{ id, ...choice }]))
    .toSorted((one, two) => Date.parse(one.at) - Date.parse(two.at));

const isKeptBy = ({ role }: Pick<Seat, "role">): boolean => !!PLACES[role];

const isIn = (seat: Seat, one: z.infer<typeof Place>): boolean =>
  one.role === seat.role && !!PLACES[seat.role]?.every((field) => one[field] === seat[field]);

const of = (seat: Seat): Choice[] => all().filter((one) => isIn(seat, one));

const placeOf = (seat: Seat): z.infer<typeof Place> => pick(seat, ["role", "project", "domain", "team"]);

const changed = (place: z.infer<typeof Place>): void => {
  const keys = [...Seating.all()].flatMap(([key, seat]) => (isIn(seat, place) ? [key] : []));
  Events.publish({ topic: "memory.changed", key: "", data: { keys } });
};

const wordsOf = (text: string): string => text.toLowerCase().replace(/\W+/g, " ").trim();

const add = ({ key, seat, lines }: ChoicesAdded): void => {
  if (!isKeptBy(seat)) return;
  const held = new Set(of(seat).map(({ text }) => wordsOf(text)));
  const place = placeOf(seat);
  const from = Date.now();
  for (const [at, text] of lines.entries()) {
    if (held.has(wordsOf(text))) continue;
    const value = { ...place, text, by: Moves.latest(key), at: new Date(from + at).toISOString() };
    Documents.put({ kind: KIND, key: mintId(ID_CHARS), value });
  }
  changed(place);
};

const end = ({ id, ...choice }: Choice, reason: string): void =>
  Documents.put({ kind: KIND, key: id, value: { ...choice, gone: { at: new Date().toISOString(), reason } } });

const drop = ({ seat, n, reason }: ChoiceDropped): string => {
  if (!seat || !isKeptBy(seat)) throw new Refusal("only a lead keeps choices, so leave out `isChoice`", 2);
  const choices = of(seat);
  const choice = choices[n - 1];
  if (!choice)
    throw new Refusal(
      choices.length ? `your choices are 1 to ${choices.length}, so there is no ${n}` : "you hold no choices yet",
      2,
    );
  end(choice, reason);
  changed(seat);
  return choice.text;
};

const amend = ({ key, seat, changes }: ChoicesAmended): void => {
  const at = new Date().toISOString();
  for (const { id, text } of changes) {
    const held = Documents.get({ kind: KIND, key: id, schema: Stored });
    if (held && !isIn(seat, held)) continue;
    const { gone, ...choice } = held ?? { ...placeOf(seat), text: "", by: Moves.latest(key), at, hand: { at } };
    if (text) Documents.put({ kind: KIND, key: id, value: Hand.write(choice, text) });
    else if (held && !gone) end({ id, ...choice }, Hand.REASON);
  }
  changed(seat);
};

const endProject = (project: string): void => {
  for (const choice of all()) if (choice.project === project) end(choice, "its project was removed");
};

const restamp = (isThere: (choice: Choice) => boolean, now: Partial<Choice>): void => {
  for (const { id, ...choice } of all().filter(isThere))
    Documents.put({ kind: KIND, key: id, value: { ...choice, ...now } });
};

const carryTeam = ({ from, to }: Renamed): void => restamp(({ team }) => team === from, { team: to });

const carryDomain = ({ project, from, to }: DomainCarry): void =>
  restamp((one) => one.project === project && one.domain === from, { domain: to });

const keptOf = ({ at, hand }: Choice): string =>
  hand ? `written by the user by hand ${hand.at.slice(0, 10)}` : `kept ${at.slice(0, 10)}`;

const textOf = (seat: Seat, chars = TOLD_CHARS): string | undefined => {
  if (!isKeptBy(seat)) return undefined;
  const lines = of(seat).map((one, index) => `${index + 1}. ${one.text} (${keptOf(one)})`);
  const told = lastWithin(lines, chars - HEAD_CHARS);
  const left = lines.length - told.length;
  return [
    "<seat-choices>",
    HEAD,
    ...(left ? [`${plural(left, "older one")} left out here, which your \`search\` tool finds.`] : []),
    ...(lines.length ? told : ["None yet."]),
    "</seat-choices>",
  ].join("\n");
};

export const Choices = { KIND, add, all, amend, carryDomain, carryTeam, drop, endProject, isKeptBy, of, textOf };
