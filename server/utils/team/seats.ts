import z from "zod";
import { SidecarConfig, type TeamSeat } from "../../../lib/config.ts";
import { Env } from "../../../lib/env.ts";
import type { Renamed, Role } from "../../../shared/types/workstream/state.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { Documents, type Kept } from "../../db/documents.ts";
import * as Events from "../../db/events.ts";
import { Moves } from "../conversation/list/move.ts";
import { Seating } from "./seating.ts";
import { Count } from "../../../shared/utils/count.ts";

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
  DL: { line: 750_000, model: "opus", effort: "high" },
  EA: { line: 400_000, model: "opus", effort: "medium" },
  PL: { line: 400_000, model: "opus", effort: "medium" },
  OA: { line: 400_000, model: "opus", effort: "high" },
};

const RAISED = { model: "opus", effort: "high" };
const MODELS = [/haiku/, /sonnet/, /opus/, /fable|mythos/];
const EFFORTS = ["low", "medium", "high", "xhigh", "max"] as const;
const CEILING = 600_000;
const SOFT_SHARE = 0.75;
const LEADS: readonly Role[] = ["EA", "PL", "DL", "AL"];
const KIND = "allocation";

const Override = z.object({
  line: z.number().positive().optional(),
  model: z.string().min(1).optional(),
  effort: z.string().min(1).optional(),
});
const Held = z.object({ tokens: z.number().positive(), slug: z.string(), isRaised: z.boolean().optional() });
type Held = z.infer<typeof Held>;

const overrideOf = (given: unknown): Partial<SeatTerms> => {
  const read = Override.safeParse(given ?? {});
  return read.success ? read.data : {};
};

const own = (seat: Role | "raised"): Partial<SeatTerms> => overrideOf(SidecarConfig.read().seats?.[seat]);

const isTeamSeat = (seat: Role): seat is TeamSeat => seat === "AL" || seat === "IC";

const teamOwn = (seat: Role, team?: string): Partial<SeatTerms> =>
  team && isTeamSeat(seat) ? overrideOf(SidecarConfig.read().teamSeats?.[team]?.[seat]) : {};

const termsOf = (seat: Role, team?: string): SeatTerms => ({ ...TERMS[seat], ...own(seat), ...teamOwn(seat, team) });

const ceiling = (): number => SidecarConfig.read().allocationCeiling ?? CEILING;

// A model ranks by its family, which no other family's name contains, so a variant such as opus[1m] ranks as opus.
const modelRank = (model: string): number => MODELS.findIndex((family) => family.test(model));

// An effort ranks by its exact name, because xhigh contains high.
const effortRank = (effort: string): number => EFFORTS.findIndex((one) => one === effort);

const higher = (rank: (value: string) => number, [theirs, raised]: [string, string]): string =>
  rank(raised) > rank(theirs) ? raised : theirs;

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
  `Your seat is raised to ${model} at ${effort} effort with a ${Count.whole(line ?? ceiling())} line, so the research and investigation your task needs are yours.`;

const toldAtStart = (team?: string): string | undefined =>
  startsRaised(team) ? toldRaised(termsOf("IC", team)) : undefined;

const teamOf = (given: string): string | undefined => Seating.of(given)?.team;

const of = (given: string): Role | undefined => Seating.of(given)?.role;

const heldFor = (key: string): Kept<Held> | undefined => Moves.keptFor({ key, kind: KIND, schema: Held });

const isRaised = (given: string): boolean => !!heldFor(given)?.value.isRaised;

const lineOf = (given: string): number | undefined => {
  const key = Moves.latest(given);
  const seat = of(key);
  if (!seat) return undefined;
  return (seat === "IC" ? heldFor(key)?.value.tokens : undefined) ?? termsOf(seat, teamOf(key)).line;
};

const softLineOf = (given: string): number | undefined => {
  const line = lineOf(given);
  return line && line * SOFT_SHARE;
};

// A lead is written to again after hours, and then reads its whole conversation anew, so it gets short sooner.
const quietLineOf = (given: string): number => {
  const seat = of(given);
  return seat && LEADS.includes(seat) ? Env.context.leadTokens : Env.context.longTokens;
};

const describe = ({ model, effort, line }: Partial<SeatTerms>): string =>
  [model && `on ${model}`, effort && `at ${effort} effort`, line && `with a ${Count.whole(line)} line`]
    .filter(Boolean)
    .join(" ");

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
  const held = heldFor(given);
  if (!held) return;
  Documents.drop(KIND, held.key);
  changed(Moves.latest(given));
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
  quietLineOf,
  raised,
  release,
  setTeam,
  softLineOf,
  teamOf,
  termsOf,
  toldAtStart,
  toldRaised,
};
