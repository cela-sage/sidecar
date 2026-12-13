import { randomUUID } from "node:crypto";
import z from "zod";
import { CareerEvent, MemoryKind, type Person } from "../../../shared/types/session.ts";
import { Refusal } from "../../../lib/sidecar/refusal.ts";
import { Documents } from "../../db/documents.ts";
import { Streams } from "../../db/streams.ts";
import { Moves } from "./moves.ts";
import { Seating } from "./seating.ts";

const KIND = "person";
const MAX_CHARS = 2000;

const Memory = z.object({ text: z.string(), as: z.enum(MemoryKind), source: z.string(), at: z.string() });
const Step = z.object({
  event: z.enum(CareerEvent),
  key: z.string(),
  seat: Seating.Held.omit({ probe: true }),
  at: z.string(),
});

const Stored = z.object({
  key: z.string(),
  memory: z.array(Memory),
  career: z.array(Step),
  archived: z.string().optional(),
  personality: z.string().optional(),
  vibe: z.string().optional(),
});

type Stored = z.infer<typeof Stored>;

interface Voice {
  personality: string;
  vibe?: string;
}

type Change =
  | { change: "minted"; key: string }
  | { change: "archived"; key: string }
  | { change: "personality"; key: string; was?: Partial<Voice>; now: Voice };

interface Held {
  id: string;
  at: number;
  value: Stored;
}

const living = (): Map<string, Held> => {
  const latest = Moves.follow();
  return new Map(
    Documents.all(KIND, Stored)
      .filter(({ value }) => !value.archived)
      .map(({ key: id, at, value }) => [latest(value.key), { id, at, value }]),
  );
};

const personOf = ({ id, at, value: { memory, career, personality, vibe } }: Held, key: string): Person => ({
  id,
  key,
  at,
  memory,
  career,
  ...(personality ? { personality } : {}),
  ...(vibe ? { vibe } : {}),
});

const of = (given: string): Person | undefined => {
  const key = Moves.latest(given);
  const held = living().get(key);
  return held && personOf(held, key);
};

interface Changing {
  id: string;
  value: Stored;
  change: Change;
}

const write = ({ id, value, change }: Changing): void => {
  Streams.append({ stream: `${KIND}:${id}`, body: change });
  Documents.put({ kind: KIND, key: id, value });
};

// Minted when first needed, an agent's first face or the Assistant's first memory, so a conversation the sidecar never seated has none.
const mint = (given: string): Person | undefined => {
  const key = Moves.latest(given);
  const had = of(key);
  if (had || !Seating.of(key)) return had;
  write({ id: randomUUID(), value: { key, memory: [], career: [] }, change: { change: "minted", key } });
  return of(key);
};

// Only the key the person sits at now, since an old key a respawn left behind is removed while the person lives on.
const archive = (key: string): void => {
  const held = living().get(key);
  if (!held) return;
  const value = { ...held.value, archived: new Date().toISOString() };
  write({ id: held.id, value, change: { change: "archived", key } });
};

const all = (): Person[] => [...living()].map(([key, held]) => personOf(held, key));

interface SoulAsk extends Voice {
  key: string;
}

interface Souled {
  was?: string;
  now: string;
}

// The drafter and sidecar soul both write here, so the cap is checked once and the history keeps what each write replaced.
const soul = ({ key: given, personality, vibe }: SoulAsk): Souled => {
  if (personality.length > MAX_CHARS)
    throw new Refusal(`a personality holds at most ${MAX_CHARS} characters, and this one has ${personality.length}`, 2);
  const key = Moves.latest(given);
  const held = living().get(key);
  if (!held) throw new Refusal(`no person sits at ${key}`, 2);
  const { personality: was, vibe: wasVibe } = held.value;
  const kept = vibe ?? wasVibe;
  const now = { personality, ...(kept ? { vibe: kept } : {}) };
  const before = { ...(was ? { personality: was } : {}), ...(wasVibe ? { vibe: wasVibe } : {}) };
  const change: Change = { change: "personality", key, ...(was || wasVibe ? { was: before } : {}), now };
  write({ id: held.id, value: { ...held.value, ...now }, change });
  return { ...(was ? { was } : {}), now: personality };
};

export const People = { MAX_CHARS, all, archive, mint, of, soul };
