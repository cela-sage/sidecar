import z from "zod";
import * as Events from "../../../db/events.ts";
import type { Moved } from "../../../../shared/types/conversation/status.ts";
import { BusyRules, type Busy, type BusyTurn, type Edges } from "../../../../shared/utils/conversation/busy.ts";
import { Presences } from "../list/presence.ts";
import { Seen } from "../list/seen.ts";
import { Naps } from "../sleep/naps.ts";
import { QuietTurns } from "./quiet.ts";

const Edge = z.object({ turn: z.boolean().optional(), compact: z.boolean().optional(), at: z.number() });

interface Reported {
  edges: Edges;
  at: Record<keyof Edges, number>;
}

const inferred = new Map<string, Busy>();
const reported = new Map<string, Reported>();
const states = new Map<string, Busy>();
const inTurn = new Set<string>();

const publish = (key: string, now: Busy): void => {
  const presence = Presences.ofKey(key);
  const isNapping = presence === "offline" && Naps.has(key);
  const data = { key, ...now, presence, ...(isNapping ? { napping: true as const } : {}) };
  Events.publish({ topic: "conversation.changed", key, data });
};

const busyOf = (key: string): Busy =>
  BusyRules.told(inferred.get(key) ?? BusyRules.IDLE, reported.get(key)?.edges ?? BusyRules.CALM);

// A reaction shows that the user has read the chat, while a turn another agent started leaves what they had not read.
const ended = (key: string): void => {
  const quiet = QuietTurns.of(key);
  if (quiet === "aside") return;
  Seen.ended(key);
  if (quiet) Seen.see(key, Date.now());
};

// The seen mark moves before the change goes out, so the working mark gives way to the dot. A compaction alone leaves nothing to read.
const settle = (key: string): void => {
  const was = states.get(key) ?? BusyRules.IDLE;
  const now = busyOf(key);
  if (now.asking || reported.get(key)?.edges.turn) inTurn.add(key);
  if (BusyRules.same(was, now)) return;
  if (now.doing || now.asking) states.set(key, now);
  else states.delete(key);
  if (was.doing && !now.doing && inTurn.delete(key)) ended(key);
  publish(key, now);
};

const infer = (key: string, now: Busy): void => {
  if (now.doing || now.asking) inferred.set(key, now);
  else inferred.delete(key);
  settle(key);
};

const republish = (key: string): void => {
  if (Presences.ofKey(key) === "offline") {
    inferred.delete(key);
    reported.delete(key);
    states.delete(key);
    inTurn.delete(key);
  }
  publish(key, states.get(key) ?? BusyRules.IDLE);
};

const heard = (key: string, turns: BusyTurn[]): void => {
  let now = inferred.get(key) ?? BusyRules.IDLE;
  for (const turn of turns) now = BusyRules.next(now, turn);
  infer(key, now);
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
  inTurn.delete(from);
  publish(from, BusyRules.IDLE);
  settle(to);
};

const snapshot = (): Record<string, Busy> => Object.fromEntries(states);

export const TurnBus = { Edge, ask, edge, heard, moved, republish, snapshot };
