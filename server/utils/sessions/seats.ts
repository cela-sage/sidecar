import { join } from "node:path";
import z from "zod";
import { readTextSafe } from "../../../lib/files.ts";
import { SidecarConfig, type TeamSeat } from "../../../lib/sidecar/config.ts";
import { Sidecar } from "../../../lib/sidecar/paths.ts";
import { Stamp } from "../../../lib/sidecar/stamp.ts";
import type { Role } from "../../../shared/types/task.ts";
import { Titles } from "../../../shared/utils/titles.ts";
import { Documents } from "../../db/documents.ts";
import * as Events from "../../db/events.ts";
import { liveSessions } from "./index.ts";
import { Moves } from "./moves.ts";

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
  IC: { line: 250_000, model: "sonnet", effort: "high" },
  AL: { line: 600_000, model: "opus", effort: "high" },
  SL: { line: 750_000, model: "opus", effort: "xhigh" },
  DL: { model: "opus", effort: "xhigh" },
  EA: { model: "sonnet", effort: "xhigh" },
};

const RAISED = { model: "opus", effort: "xhigh" };
const MODELS = ["haiku", "sonnet", "opus"];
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

const ceiling = (): number => SidecarConfig.read().allocationCeiling ?? CEILING;

// A model ranks by its family, which no other family's name contains, so a variant such as opus[1m] ranks as opus.
const modelRank = (model: string): number => MODELS.findIndex((family) => model.includes(family));

// An effort ranks by its exact name, because xhigh contains high.
const effortRank = (effort: string): number => EFFORTS.findIndex((one) => one === effort);

// A tie keeps the team's own value, so a variant it chose, such as a 1m window, survives the raise.
const higher = (rank: (value: string) => number, [theirs, raised]: [string, string]): string =>
  rank(raised) > rank(theirs) ? raised : theirs;

// A raised line is always the ceiling, so allocationCeiling moves it and seats.raised only its model and effort.
const raised = (team?: string): Required<SeatTerms> => {
  const global = { ...RAISED, ...own("raised"), line: ceiling() };
  if (!Object.keys(teamOwn("IC", team)).length) return global;
  const { model, effort, line = 0 } = termsOf("IC", team);
  return {
    model: higher(modelRank, [model, global.model]),
    effort: higher(effortRank, [effort, global.effort]),
    line: Math.max(line, global.line),
  };
};

const startsRaised = (team?: string): boolean => {
  if (!Object.keys(teamOwn("IC", team)).length) return false;
  const { model, effort } = termsOf("IC", team);
  const global = raised();
  return modelRank(model) >= modelRank(global.model) && effortRank(effort) >= effortRank(global.effort);
};

const toldRaised = ({ model, effort, line }: SeatTerms = raised()): string =>
  `Your seat is raised to ${model} at ${effort} effort with a ${Math.round((line ?? ceiling()) / 1000)}k line, so the research and investigation your task needs are yours.`;

// A contributor's role file holds research back until a line says its seat is raised, and a team's own terms can raise it from the start.
const toldAtStart = (team?: string): string | undefined =>
  startsRaised(team) ? toldRaised(termsOf("IC", team)) : undefined;

const ticketTeamOf = (slug: string): string | undefined =>
  Stamp.fields(readTextSafe(join(Sidecar.artifacts(), `${slug}.md`)) ?? "").team;

// A seat's title names its team, or one of the team's tickets, right after the role.
const teamOf = (name = ""): string | undefined => {
  const title = Titles.parse(name);
  const slug = title && Titles.isSlugged(title.role) ? Titles.wordAfterRole(title) : undefined;
  const teams = SidecarConfig.read().teamSeats ?? {};
  if (!slug || teams[slug] || !Object.keys(teams).length) return slug;
  return ticketTeamOf(slug) ?? slug;
};

const nameOf = (given: string): string | undefined => {
  const key = Moves.latest(given);
  return liveSessions({ scope: "live", key }).find((one) => one.key === key)?.name;
};

const of = (given: string): Role | undefined => {
  const name = nameOf(given);
  return name ? Titles.parse(name)?.role : undefined;
};

const heldFor = (key: string): { key: string; tokens: number; isRaised?: boolean } | undefined => {
  const hit = Documents.all(KIND, Held).find((one) => Moves.latest(one.key) === key);
  return hit && { key: hit.key, ...hit.value };
};

const isRaised = (given: string): boolean => !!heldFor(Moves.latest(given))?.isRaised;

const lineOf = (given: string): number | undefined => {
  const key = Moves.latest(given);
  const seat = of(key);
  if (!seat) return undefined;
  return (seat === "IC" ? heldFor(key)?.tokens : undefined) ?? termsOf(seat, teamOf(nameOf(key))).line;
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

const changed = (key: string): void => Events.publish({ topic: "usage.changed", key, data: { key } });

const allocate = ({ key, tokens, slug, isRaised }: Allocation): void => {
  Documents.put({ kind: KIND, key, value: { tokens, slug, ...(isRaised ? { isRaised } : {}) } });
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
  ceiling,
  describe,
  isRaised,
  lineOf,
  nameOf,
  of,
  raised,
  release,
  setTeam,
  teamOf,
  termsOf,
  toldAtStart,
  toldRaised,
};
