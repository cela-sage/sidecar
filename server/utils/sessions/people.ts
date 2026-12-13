import { randomUUID } from "node:crypto";
import z from "zod";
import { CareerEvent, MemoryKind, type Person } from "../../../shared/types/session.ts";
import { Documents } from "../../db/documents.ts";
import { Streams } from "../../db/streams.ts";
import { Moves } from "./moves.ts";
import { Seating } from "./seating.ts";

const KIND = "person";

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
});

type Stored = z.infer<typeof Stored>;

type Change = { change: "minted"; key: string } | { change: "archived"; key: string };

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

const personOf = ({ id, at, value: { memory, career } }: Held, key: string): Person => ({
  id,
  key,
  at,
  memory,
  career,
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

export const People = { archive, mint, of };
