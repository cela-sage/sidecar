import { pick } from "es-toolkit";
import z from "zod";
import { Refusal } from "../../../lib/refusal.ts";
import type { Seat } from "../../../shared/types/conversation/status.ts";
import type { Renamed, Role } from "../../../shared/types/workstream/state.ts";
import { lastWithin, mintId, plural } from "../../../shared/utils/text.ts";
import { Documents } from "../../db/documents.ts";
import { Moves } from "../conversation/list/move.ts";
import { type DomainCarry, Seating } from "../team/seating.ts";

const KIND = "choice";
const ID_CHARS = 12;
const TOLD_CHARS = 6000;
const HEAD_CHARS = 400;

const Place = Seating.Held.pick({ role: true, project: true, domain: true, team: true });
const Stored = Place.extend({
  text: z.string(),
  by: z.string(),
  at: z.string(),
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

const of = (seat: Seat): Choice[] => {
  const fields = PLACES[seat.role];
  return fields
    ? all().filter((one) => one.role === seat.role && fields.every((field) => one[field] === seat[field]))
    : [];
};

const wordsOf = (text: string): string => text.toLowerCase().replace(/\W+/g, " ").trim();

const add = ({ key, seat, lines }: ChoicesAdded): void => {
  if (!isKeptBy(seat)) return;
  const held = new Set(of(seat).map(({ text }) => wordsOf(text)));
  const place = pick(seat, ["role", "project", "domain", "team"]);
  const from = Date.now();
  for (const [at, text] of lines.entries()) {
    if (held.has(wordsOf(text))) continue;
    const value = { ...place, text, by: Moves.latest(key), at: new Date(from + at).toISOString() };
    Documents.put({ kind: KIND, key: mintId(ID_CHARS), value });
  }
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
  return choice.text;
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

const textOf = (seat: Seat, chars = TOLD_CHARS): string | undefined => {
  if (!isKeptBy(seat)) return undefined;
  const lines = of(seat).map(({ text, at }, index) => `${index + 1}. ${text} (kept ${at.slice(0, 10)})`);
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

export const Choices = { KIND, add, all, carryDomain, carryTeam, drop, endProject, isKeptBy, of, textOf };
