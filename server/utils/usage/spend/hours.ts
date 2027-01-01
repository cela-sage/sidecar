import { eq } from "drizzle-orm";
import { db } from "../../../db/index.ts";
import { PackedReplies } from "../../../db/packed.ts";
import { spendFiles, spendHours } from "../../../db/schema.ts";
import type { MessageUse } from "../../conversation/worked/use.ts";
import { Prices, type Billed } from "../price.ts";
import type { PlaceOf, Spender } from "./place.ts";

type Row = typeof spendHours.$inferInsert;

export interface Said extends Spender {
  said: MessageUse;
}

export interface Worked extends Spender {
  model: string;
  until: number;
}

export type FileRead = typeof spendFiles.$inferInsert;

export interface HourPage {
  say: (said: Said) => boolean;
  work: (worked: Worked) => void;
  keep: (file: FileRead) => void;
}

interface Counted {
  billed: Pick<Billed, "input" | "writtenShort" | "writtenLong" | "read">;
  usd: number;
}

const HOUR_MS = 3_600_000;

const hourOf = (at: number): number => Math.floor(at / HOUR_MS) * HOUR_MS;

// A model with no known price keeps its tokens and no cost, so the cost can be worked out once there is one.
const pay = (row: Row, usd: number): void => {
  if (typeof row.usd === "number") row.usd += usd;
};

const NOTHING: Counted = { billed: { input: 0, writtenShort: 0, writtenLong: 0, read: 0 }, usd: 0 };

// An hour keeps only a reply's output, so a reply whose first row came in an earlier piece is taken to differ in that alone.
const withOutput = ({ billed, use }: MessageUse, output: number): Counted => ({
  billed,
  usd: use.usd - (use.output - output) * use.perOutput,
});

/** The hours that one piece of a transcript touches, written in one step with how far it was read. */
const open = (placeOf: PlaceOf): HourPage => {
  const hours = new Map<number, Row[]>();
  const changed = new Set<Row>();
  const latest = new Map<string, Counted>();

  const rowsIn = (hour: number): Row[] => {
    const rows = hours.get(hour) ?? db().select().from(spendHours).where(eq(spendHours.hour, hour)).all();
    hours.set(hour, rows);
    return rows;
  };

  const rowOf = (spender: Spender, model: string): Row => {
    const hour = hourOf(spender.at);
    const { conversation } = spender;
    const rows = rowsIn(hour);
    let row = rows.find((one) => one.conversation === conversation && one.model === model);
    if (!row) {
      const nothing = { output: 0, input: 0, writtenShort: 0, writtenLong: 0, cacheReads: 0, workedMs: 0 };
      const priced = Prices.isKnown(model) ? { usd: 0 } : {};
      row = { hour, conversation, model, ...nothing, ...priced, ...placeOf(spender), replies: new Map() };
      rows.push(row);
    }
    changed.add(row);
    return row;
  };

  // A reply's rows repeat its use, also in a fork, and a later one with more output is nearer the truth. It answers whether the reply is new.
  const say = ({ said, ...spender }: Said): boolean => {
    const { billed, id, use } = said;
    const reply = PackedReplies.idOf(id);
    const hour = hourOf(spender.at);
    const held = [hour, hour - HOUR_MS].flatMap(rowsIn).find(({ replies }) => replies.has(reply));
    const output = held?.replies.get(reply) ?? 0;
    if (held && use.output <= output) return false;
    const row = held ?? rowOf(spender, Prices.nameOf(billed.model) ?? "");
    const was = held ? (latest.get(reply) ?? withOutput(said, output)) : NOTHING;
    row.replies.set(reply, use.output);
    row.output += use.output - output;
    row.input += billed.input - was.billed.input;
    row.writtenShort += billed.writtenShort - was.billed.writtenShort;
    row.writtenLong += billed.writtenLong - was.billed.writtenLong;
    row.cacheReads += billed.read - was.billed.read;
    pay(row, use.usd - was.usd);
    latest.set(reply, { billed, usd: use.usd });
    changed.add(row);
    return !held;
  };

  const work = ({ model, until, ...spender }: Worked): void => {
    for (let { at } = spender; at < until; at = hourOf(at) + HOUR_MS)
      rowOf({ ...spender, at }, model).workedMs += Math.min(until, hourOf(at) + HOUR_MS) - at;
  };

  const keep = (file: FileRead): void =>
    db().transaction(() => {
      for (const row of changed)
        db()
          .insert(spendHours)
          .values(row)
          .onConflictDoUpdate({ target: [spendHours.hour, spendHours.conversation, spendHours.model], set: row })
          .run();
      db().insert(spendFiles).values(file).onConflictDoUpdate({ target: spendFiles.file, set: file }).run();
    });

  return { keep, say, work };
};

export const SpendHours = { open };
