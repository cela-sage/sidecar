import z from "zod";
import * as Events from "../../../db/events.ts";
import type { Moved } from "../../../../shared/types/conversation/status.ts";
import { BusyRules, type Busy, type BusyTurn, type Edges } from "../../../../shared/utils/conversation/busy.ts";
import { Presences } from "../list/presence.ts";
import { Seen } from "../list/seen.ts";

const Edge = z.object({ turn: z.boolean().optional(), compact: z.boolean().optional(), at: z.number() });

interface Reported {
  edges: Edges;
  at: Record<keyof Edges, number>;
}

const inferred = new Map<string, Busy>();
const reported = new Map<string, Reported>();
const states = new Map<string, Busy>();
const quiet = new Map<string, ReturnType<typeof setTimeout>>();

const publish = (key: string, now: Busy): void =>
  Events.publish({ topic: "conversation.changed", key, data: { key, ...now, presence: Presences.ofKey(key) } });

const busyOf = (key: string): Busy => {
  const rows = inferred.get(key) ?? BusyRules.IDLE;
  const edges = reported.get(key)?.edges;
  return edges ? BusyRules.told(rows, edges) : rows;
};

// The seen mark moves before the change goes out, so the working mark gives way to the dot and never to a check in between.
const settle = (key: string): void => {
  const was = states.get(key) ?? BusyRules.IDLE;
  const now = busyOf(key);
  if (BusyRules.same(was, now)) return;
  if (now.doing || now.asking) states.set(key, now);
  else states.delete(key);
  if (was.doing && !now.doing) Seen.ended(key);
  publish(key, now);
};

const infer = (key: string, now: Busy): void => {
  if (now.doing || now.asking) inferred.set(key, now);
  else inferred.delete(key);
  settle(key);
};

// A kill or a wake changes no turn, so it republishes the turn the bus holds, closed when the process is gone.
const republish = (key: string): void => {
  if (Presences.ofKey(key) === "offline") {
    clearTimeout(quiet.get(key));
    inferred.delete(key);
    reported.delete(key);
    states.delete(key);
  }
  publish(key, states.get(key) ?? BusyRules.IDLE);
};

const heard = (key: string, turns: BusyTurn[]): void => {
  clearTimeout(quiet.get(key));
  let now = inferred.get(key) ?? BusyRules.IDLE;
  let arm = false;
  for (const turn of turns) ({ now, quiet: arm } = BusyRules.next(now, turn));
  infer(key, now);
  if (arm && !reported.has(key))
    quiet.set(
      key,
      setTimeout(() => infer(key, BusyRules.IDLE), BusyRules.QUIET_MS),
    );
};

const ask = (key: string, isAsking: boolean): void => {
  const was = inferred.get(key) ?? BusyRules.IDLE;
  infer(key, { doing: was.doing || isAsking, asking: isAsking });
};

// Two posts a few milliseconds apart can cross on the way, so an edge older than the one a flag already holds is dropped.
const edge = (key: string, { at, ...change }: z.infer<typeof Edge>): void => {
  const held = reported.get(key) ?? { edges: BusyRules.CALM, at: { turn: 0, compact: 0 } };
  const next: Reported = { edges: { ...held.edges }, at: { ...held.at } };
  for (const flag of ["turn", "compact"] as const) {
    const value = change[flag];
    if (typeof value !== "boolean" || at < held.at[flag]) continue;
    next.edges[flag] = value;
    next.at[flag] = at;
  }
  clearTimeout(quiet.get(key));
  reported.set(key, next);
  settle(key);
};

// A /clear changes the key with no session.start, so the new key is the same process and the same mod.
const moved = ({ from, to }: Moved): void => {
  const held = reported.get(from);
  if (held && !reported.has(to)) reported.set(to, held);
  reported.delete(from);
  inferred.delete(from);
  states.delete(from);
  publish(from, BusyRules.IDLE);
  settle(to);
};

const snapshot = (): Record<string, Busy> => Object.fromEntries(states);

export const TurnBus = { Edge, ask, edge, heard, moved, republish, snapshot };
