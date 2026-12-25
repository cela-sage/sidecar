import z from "zod";
import { SidecarConfig, type TeamSeat } from "../../../lib/config.ts";
import type { Renamed, Role } from "../../../shared/types/workstream/state.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { Documents } from "../../db/documents.ts";
import * as Events from "../../db/events.ts";
import { Moves } from "../conversation/list/move.ts";
import { Seating } from "./seating.ts";

export interface SeatTerms {
  line?: number;
  model: string;
  effort: string;
}

export interface TeamTerms {
  team: string;
  seat: TeamSeat;
  terms: Partial<SeatTerms>;
}

export interface Allocation {
  key: string;
  tokens: number;
  slug: string;
  isRaised?: boolean;
}

const TERMS: Record<Role, SeatTerms> = {
  IC: { line: 400_000, model: "opus", effort: "medium" },
  AL: { line: 400_000, model: "opus", effort: "medium" },
  SL: { line: 500_000, model: "opus", effort: "medium" },
  DL: { line: 750_000, model: "opus", effort: "high" },
  EA: { line: 400_000, model: "opus", effort: "medium" },
  OA: { line: 400_000, model: "opus", effort: "high" },
};

const RAISED = { model: "opus", effort: "high" };
const TESTER: Required<SeatTerms> = { line: 500_000, model: "sonnet", effort: "xhigh" };
// Fable and Mythos share the rank above Opus, so a raise to Opus moves a seat on neither.
const MODELS = [/haiku/, /sonnet/, /opus/, /fable|mythos/];
const EFFORTS = ["low", "medium", "high", "xhigh", "max"] as const;
const CEILING = 600_000;
const KIND = "allocation";

const Override = z.object({
  line: z.number().positive().optional(),
  model: z.string().min(1).optional(),
  effort: z.string().min(1).optional(),
});
const Held = z.object({ tokens: z.number().positive(), slug: z.string(), isRaised: z.boolean().optional() });

const overrideOf = (given: unknown): Partial<SeatTerms> => {
  const read = Override.safeParse(given ?? {});
  return read.success ? read.data : {};
};

const own = (seat: Role | "raised"): Partial<SeatTerms> => overrideOf(SidecarConfig.read().seats?.[seat]);

const isTeamSeat = (seat: Role): seat is TeamSeat => seat === "AL" || seat === "IC";

const teamOwn = (seat: Role, team?: string): Partial<SeatTerms> =>
  team && isTeamSeat(seat) ? overrideOf(SidecarConfig.read().teamSeats?.[team]?.[seat]) : {};

const termsOf = (seat: Role, team?: string): SeatTerms => ({ ...TERMS[seat], ...own(seat), ...teamOwn(seat, team) });

// A tester sits as its team's Individual Contributor, so only that team's own terms move it, never the builders' seat.
const testerTerms = (team?: string): Required<SeatTerms> => ({ ...TESTER, ...teamOwn("IC", team) });

const ceiling = (): number => SidecarConfig.read().allocationCeiling ?? CEILING;

// A model ranks by its family, which no other family's name contains, so a variant such as opus[1m] ranks as opus.
const modelRank = (model: string): number => MODELS.findIndex((family) => family.test(model));

// An effort ranks by its exact name, because xhigh contains high.
const effortRank = (effort: string): number => EFFORTS.findIndex((one) => one === effort);

// A tie keeps the team's own value, so a variant it chose, such as a 1m window, survives the raise.
const higher = (rank: (value: string) => number, [theirs, raised]: [string, string]): string =>
  rank(raised) > rank(theirs) ? raised : theirs;

// A raised line is always the ceiling, so allocationCeiling moves it and seats.raised only its model and effort.
const bar = (): Required<SeatTerms> => ({ ...RAISED, ...own("raised"), line: ceiling() });

const raised = (team?: string): Required<SeatTerms> => {
  const { model, effort, line = 0 } = termsOf("IC", team);
  const to = bar();
  return {
    model: higher(modelRank, [model, to.model]),
    effort: higher(effortRank, [effort, to.effort]),
    line: Math.max(line, to.line),
  };
};

const startsRaised = (team?: string): boolean => {
  if (!Object.keys(teamOwn("IC", team)).length) return false;
  const { model, effort } = termsOf("IC", team);
  const to = bar();
  return modelRank(model) >= modelRank(to.model) && effortRank(effort) >= effortRank(to.effort);
};

const toldRaised = ({ model, effort, line }: SeatTerms = raised()): string =>
  `Your seat is raised to ${model} at ${effort} effort with a ${Math.round((line ?? ceiling()) / 1000)}k line, so the research and investigation your task needs are yours.`;

// A contributor's role file holds research back until a line says its seat is raised, and a team's own terms can raise it from the start.
const toldAtStart = (team?: string): string | undefined =>
  startsRaised(team) ? toldRaised(termsOf("IC", team)) : undefined;

const teamOf = (given: string): string | undefined => Seating.of(given)?.team;

const of = (given: string): Role | undefined => Seating.of(given)?.role;

const heldFor = (key: string): { key: string; tokens: number; isRaised?: boolean } | undefined => {
  const hit = Documents.all(KIND, Held).find((one) => Moves.latest(one.key) === key);
  return hit && { key: hit.key, ...hit.value };
};

const isRaised = (given: string): boolean => !!heldFor(Moves.latest(given))?.isRaised;

const lineOf = (given: string): number | undefined => {
  const key = Moves.latest(given);
  const seat = of(key);
  if (!seat) return undefined;
  return (seat === "IC" ? heldFor(key)?.tokens : undefined) ?? termsOf(seat, teamOf(key)).line;
};

const sizeOf = (line: number): string => (line % 1_000_000 ? `${Math.round(line / 1000)}k` : `${line / 1_000_000}m`);

const describe = ({ model, effort, line }: Partial<SeatTerms>): string =>
  [model && `on ${model}`, effort && `at ${effort} effort`, line && `with a ${sizeOf(line)} line`]
    .filter(Boolean)
    .join(" ");

// Terms with no field clear the seat, and a team left with neither seat leaves the file.
const setTeam = ({ team, seat, terms }: TeamTerms): void => {
  const all = SidecarConfig.read().teamSeats ?? {};
  const seats = { ...all[team], [seat]: Object.keys(terms).length ? terms : undefined };
  const kept = Object.entries({ ...all, [team]: seats }).filter(([, one]) => one.AL || one.IC);
  SidecarConfig.write({ teamSeats: Object.fromEntries(kept) });
};

const carryTeam = ({ from, to }: Renamed): void => {
  const all = SidecarConfig.read().teamSeats ?? {};
  const { [from]: terms, ...rest } = all;
  if (terms) SidecarConfig.write({ teamSeats: { ...rest, [to]: terms } });
  for (const { key, value } of Documents.all(KIND, Held))
    if (value.slug === from) Documents.put({ kind: KIND, key, value: { ...value, slug: to } });
};

const changed = (key: string): void => Events.publish({ topic: "usage.changed", key, data: { key } });

const allocate = ({ key, tokens, slug, isRaised }: Allocation): void => {
  Documents.put({ kind: KIND, key, value: { tokens, slug, ...filled({ isRaised }) } });
  changed(key);
};

const release = (given: string): void => {
  const key = Moves.latest(given);
  const held = heldFor(key);
  if (held && Documents.drop(KIND, held.key)) changed(key);
};

export const Seats = {
  EFFORTS,
  allocate,
  carryTeam,
  ceiling,
  describe,
  isRaised,
  lineOf,
  of,
  raised,
  release,
  setTeam,
  teamOf,
  termsOf,
  testerTerms,
  toldAtStart,
  toldRaised,
};
