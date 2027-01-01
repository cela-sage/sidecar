import { customType } from "drizzle-orm/sqlite-core";
import { chunk } from "es-toolkit";
import z from "zod";
import type { LimitMark } from "../../shared/types/usage.ts";
import { Json } from "../../lib/json.ts";

const Packed = z.array(z.number());

const pack = (marks: LimitMark[]): number[] =>
  marks.flatMap(({ at, percentUsed }, index) => [at - (marks[index - 1]?.at ?? 0), percentUsed]);

const unpack = (packed: number[]): LimitMark[] => {
  let at = 0;
  return chunk(packed, 2).map(([after = 0, percentUsed = 0]) => ({ at: (at += after), percentUsed }));
};

/** A curve as one row of numbers, for each point the time since the one before and the percent. */
export const packedMarks = customType<{ data: LimitMark[]; driverData: string }>({
  dataType: () => "text",
  fromDriver: (text) => unpack(Packed.parse(Json.of(text))),
  toDriver: (marks) => JSON.stringify(pack(marks)),
});
