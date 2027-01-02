import { randomUUID } from "node:crypto";
import { isEqual, partition, uniq } from "es-toolkit";
import z from "zod";
import { Refusal } from "../../../lib/refusal.ts";
import {
  CareerEvent,
  MemoryKind,
  type CareerStep,
  type Memory,
  type Person,
  type Recalled,
} from "../../../shared/types/conversation/status.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { PersonalityForm, type PersonalityOwn } from "../../../shared/utils/personality.ts";
import { Documents } from "../../db/documents.ts";
import { Streams } from "../../db/streams.ts";
import { Moves } from "../conversation/list/move.ts";
import { Seating } from "../team/seating.ts";

const KIND = "person";
const MEMORY_CHARS = 6000;
const SUMMARY = "your summary";

const Line = z.object({ text: z.string(), as: z.enum(MemoryKind), source: z.string(), at: z.string() });
const Where = Seating.Held.omit({ probe: true });
const Step = z.object({ event: z.enum(CareerEvent), key: z.string(), seat: Where, at: z.string() });

const Stored = z.object({
  key: z.string(),
  memory: z.array(Line),
  career: z.array(Step),
  archived: z.string().optional(),
  lines: PersonalityForm.Own.optional(),
  personality: z.string().optional(),
});

type Stored = z.infer<typeof Stored>;

type Change =
  | { change: "minted"; key: string }
  | { change: "remembered"; line: Memory }
  | { change: "promised"; was: Memory[]; now: Memory[] }
  | { change: "forgot"; line: Memory; reason: string }
  | { change: "career"; line: CareerStep }
  | { change: "archived"; key: string }
  | { change: "personality"; key: string; was?: PersonalityOwn | string; now: PersonalityOwn };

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

const personOf = ({ id, at, value: { memory, career, lines, personality } }: Held, key: string): Person => ({
  id,
  key,
  at,
  memory,
  career,
  ...filled({ lines, was: lines ? undefined : personality }),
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

const minted = (given: string): Held | undefined => {
  const key = Moves.latest(given);
  const had = living().get(key);
  if (had || !Seating.of(key)) return had;
  write({ id: randomUUID(), value: { key, memory: [], career: [] }, change: { change: "minted", key } });
  return living().get(key);
};

export interface Stepping {
  key: string;
  event: CareerEvent;
}

const step = ({ key: given, event }: Stepping): void => {
  const key = Moves.latest(given);
  const held = minted(key);
  const seat = Seating.of(key);
  if (!held || !seat) return;
  const line = { event, key, seat: Where.parse(seat), at: new Date().toISOString() };
  const value = { ...held.value, career: [...held.value.career, line] };
  write({ id: held.id, value, change: { change: "career", line } });
};

const mint = (given: string): void => {
  if (!living().has(Moves.latest(given))) step({ key: given, event: "spawn" });
};

const own = (key: string): Held => {
  const held = minted(key);
  if (!held) throw new Refusal("this conversation is no agent Sidecar seated, so it keeps no memory", 2);
  return held;
};

const lineOf = ({ text, as, source, at }: Memory, index: number): string =>
  `${index + 1}. ${as}: ${text} (${source}, ${at.slice(0, 10)})`;

const textOf = (memory: Memory[]): string => memory.map(lineOf).join("\n");

const recalledOf = (memory: Memory[]): Recalled => {
  const text = textOf(memory);
  return { text, lines: memory.length, size: text.length, cap: MEMORY_CHARS };
};

const recall = (key: string): Recalled => recalledOf(own(key).value.memory);

export interface Remembering extends Omit<Memory, "at"> {
  key: string;
}

const remember = ({ key, ...line }: Remembering): Recalled => {
  const { id, value } = own(key);
  const added = { ...line, at: new Date().toISOString() };
  const memory = [...value.memory, added];
  const size = textOf(memory).length;
  if (size > MEMORY_CHARS)
    throw new Refusal(
      `that line makes your memory ${size} characters, past its ${MEMORY_CHARS}, so nothing was written: merge or drop lines first with your \`forget\` tool`,
      2,
    );
  write({ id, value: { ...value, memory }, change: { change: "remembered", line: added } });
  return recalledOf(memory);
};

export interface Promising {
  key: string;
  promised: string[];
}

const isFiled = ({ as, source }: Memory): boolean => as === "commitment" && source === SUMMARY;

/** Each summary lists every promise still open, so its list takes the place of the one before. */
const promise = ({ key, promised }: Promising): void => {
  const { id, value } = own(key);
  const [was, others] = partition(value.memory, isFiled);
  const at = new Date().toISOString();
  const texts = uniq(promised).filter((text) => !others.some((line) => line.text === text));
  const now = texts.map(
    (text): Memory => was.find((line) => line.text === text) ?? { text, as: "commitment", source: SUMMARY, at },
  );
  while (now.length && textOf([...others, ...now]).length > MEMORY_CHARS) now.pop();
  if (now.length < texts.length)
    console.error(`[person] ${key}'s memory is full, so ${texts.length - now.length} of its promises stay out of it`);
  if (isEqual(was, now)) return;
  write({ id, value: { ...value, memory: [...others, ...now] }, change: { change: "promised", was, now } });
};

export interface Forgetting {
  key: string;
  n: number;
  reason: string;
}

const forget = ({ key, n, reason }: Forgetting): Recalled => {
  const { id, value } = own(key);
  const line = value.memory[n - 1];
  if (!line)
    throw new Refusal(
      value.memory.length
        ? `your memory holds lines 1 to ${value.memory.length}, so there is no line ${n}`
        : "your memory is empty, so there is nothing to forget",
      2,
    );
  const memory = value.memory.filter((_, index) => index !== n - 1);
  write({ id, value: { ...value, memory }, change: { change: "forgot", line, reason } });
  return recalledOf(memory);
};

// Only the key the person sits at now, since an old key a respawn left behind is removed while the person lives on.
const archive = (key: string): void => {
  const held = living().get(key);
  if (!held) return;
  const value = { ...held.value, archived: new Date().toISOString() };
  write({ id: held.id, value, change: { change: "archived", key } });
};

const all = (): Person[] => [...living()].map(([key, held]) => personOf(held, key));

/** Everybody who ever sat here, since what the user told one who left still holds for who comes next. */
const ever = (): Person[] => {
  const latest = Moves.follow();
  return Documents.all(KIND, Stored).map(({ key: id, at, value }) => personOf({ id, at, value }, latest(value.key)));
};

export interface Shaping {
  key: string;
  lines: PersonalityOwn;
}

const shape = ({ key: given, lines: now }: Shaping): void => {
  const key = Moves.latest(given);
  const held = living().get(key);
  if (!held) throw new Refusal(`no person sits at ${key}`, 2);
  const { personality, ...value } = held.value;
  const change: Change = { change: "personality", key, ...filled({ was: value.lines ?? personality }), now };
  write({ id: held.id, value: { ...value, lines: now }, change });
};

export const People = { all, archive, ever, forget, mint, of, promise, recall, remember, shape, step, textOf };
