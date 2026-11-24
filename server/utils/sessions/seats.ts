import z from "zod";
import { SidecarConfig } from "../../../lib/sidecar/config.ts";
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
const CEILING = 600_000;
const KIND = "allocation";

const Override = z.object({
  line: z.number().positive().optional(),
  model: z.string().min(1).optional(),
  effort: z.string().min(1).optional(),
});
const Held = z.object({ tokens: z.number().positive(), slug: z.string(), isRaised: z.boolean().optional() });

const own = (seat: Role | "raised"): Partial<SeatTerms> => {
  const read = Override.safeParse(SidecarConfig.read().seats?.[seat] ?? {});
  return read.success ? read.data : {};
};

const termsOf = (seat: Role): SeatTerms => ({ ...TERMS[seat], ...own(seat) });

const ceiling = (): number => SidecarConfig.read().allocationCeiling ?? CEILING;

// A raised line is always the ceiling, so allocationCeiling moves it and seats.raised only its model and effort.
const raised = (): Required<SeatTerms> => ({ ...RAISED, ...own("raised"), line: ceiling() });

const toldRaised = (): string => {
  const { model, effort, line } = raised();
  return `Your seat is raised to ${model} at ${effort} effort with a ${Math.round(line / 1000)}k line, so the research and investigation your task needs are yours.`;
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
  return (seat === "IC" ? heldFor(key)?.tokens : undefined) ?? termsOf(seat).line;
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

export const Seats = { allocate, ceiling, isRaised, lineOf, nameOf, of, raised, release, termsOf, toldRaised };
