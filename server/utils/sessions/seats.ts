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
}

const TERMS: Record<Role, SeatTerms> = {
  IC: { line: 250_000, model: "sonnet", effort: "high" },
  AL: { line: 600_000, model: "opus", effort: "high" },
  SL: { line: 750_000, model: "opus", effort: "xhigh" },
  DL: { model: "opus", effort: "xhigh" },
  EA: { model: "sonnet", effort: "xhigh" },
};

const CEILING = 600_000;
const KIND = "allocation";

const Override = z.object({
  line: z.number().positive().optional(),
  model: z.string().min(1).optional(),
  effort: z.string().min(1).optional(),
});
const Held = z.object({ tokens: z.number().positive(), slug: z.string() });

const termsOf = (seat: Role): SeatTerms => {
  const own = Override.safeParse(SidecarConfig.read().seats?.[seat] ?? {});
  return { ...TERMS[seat], ...(own.success ? own.data : {}) };
};

const ceiling = (): number => SidecarConfig.read().allocationCeiling ?? CEILING;

const nameOf = (given: string): string | undefined => {
  const key = Moves.latest(given);
  return liveSessions({ scope: "live", key }).find((one) => one.key === key)?.name;
};

const of = (given: string): Role | undefined => {
  const name = nameOf(given);
  return name ? Titles.parse(name)?.role : undefined;
};

const heldFor = (key: string): { key: string; tokens: number } | undefined => {
  const hit = Documents.all(KIND, Held).find((one) => Moves.latest(one.key) === key);
  return hit && { key: hit.key, tokens: hit.value.tokens };
};

const lineOf = (given: string): number | undefined => {
  const key = Moves.latest(given);
  const seat = of(key);
  if (!seat) return undefined;
  return (seat === "IC" ? heldFor(key)?.tokens : undefined) ?? termsOf(seat).line;
};

const changed = (key: string): void => Events.publish({ topic: "usage.changed", key, data: { key } });

const allocate = ({ key, tokens, slug }: Allocation): void => {
  Documents.put({ kind: KIND, key, value: { tokens, slug } });
  changed(key);
};

const release = (given: string): void => {
  const key = Moves.latest(given);
  const held = heldFor(key);
  if (held && Documents.drop(KIND, held.key)) changed(key);
};

export const Seats = { allocate, ceiling, lineOf, nameOf, of, release, termsOf };
