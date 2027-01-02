import z from "zod";
import { MemoryKind, type Memory } from "../../../shared/types/conversation/status.ts";
import { Hand } from "./hand.ts";

const Shape = z.object({
  id: z.string(),
  text: z.string(),
  as: z.enum(MemoryKind),
  source: z.string(),
  at: z.string(),
  hand: Hand.Shape.optional(),
});

export interface LineAmended {
  was?: Memory;
  now?: Memory;
}

export interface LineAmend {
  id: string;
  as: MemoryKind;
  after?: string;
  text?: string;
}

export interface LinesAmending {
  memory: Memory[];
  changes: LineAmend[];
  goneOf: (id: string) => Memory | undefined;
}

const Amended = z.object({ was: Shape.optional(), now: Shape.optional() });

const Gone = z.union([
  z.object({ change: z.literal("forgot"), line: Shape }).transform(({ line }) => [line]),
  z.object({ change: z.literal("promised"), was: z.array(Shape) }).transform(({ was }) => was),
  z
    .object({ change: z.literal("amended"), lines: z.array(Amended) })
    .transform(({ lines }) => lines.flatMap(({ was, now }) => (was && !now ? [was] : []))),
]);

const sourceOf = ({ at, hand, source }: Memory): string =>
  hand ? `the user by hand, ${hand.at.slice(0, 10)}` : `${source}, ${at.slice(0, 10)}`;

const lineOf = (line: Memory, index: number): string => `${index + 1}. ${line.as}: ${line.text} (${sourceOf(line)})`;

const textOf = (memory: Memory[]): string => memory.map(lineOf).join("\n");

const placeAfter = (memory: Memory[], after?: string): number =>
  after ? memory.findIndex((line) => line.id === after) + 1 || memory.length : 0;

/** The memory as the user's hand leaves it. A line they bring back is the one that went, with where it came from. */
const amended = ({ memory: before, changes, goneOf }: LinesAmending): { memory: Memory[]; lines: LineAmended[] } => {
  const lines: LineAmended[] = [];
  let memory = before;
  for (const { id, as, after, text } of changes) {
    const index = memory.findIndex((line) => line.id === id);
    const was = memory[index];
    if (!was && !text) continue;
    const at = new Date().toISOString();
    const held = was ?? goneOf(id) ?? { id, text: "", as, source: "the user", at, hand: { at } };
    const now = text ? Hand.write(held, text) : undefined;
    memory = memory.toSpliced(was ? index : placeAfter(memory, after), was ? 1 : 0, ...(now ? [now] : []));
    lines.push({ was, now });
  }
  return { memory, lines };
};

export const PersonLines = { Gone, Shape, amended, textOf };
