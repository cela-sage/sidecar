import { createHash } from "node:crypto";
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

const ID_BYTES = 6;
const REPLY_BYTES = ID_BYTES + 4;

const packReplies = (replies: Map<string, number>): Uint8Array => {
  const packed = Buffer.alloc(replies.size * REPLY_BYTES);
  let at = 0;
  for (const [id, output] of replies) {
    packed.write(id, at, ID_BYTES, "hex");
    packed.writeUInt32BE(output, at + ID_BYTES);
    at += REPLY_BYTES;
  }
  return packed;
};

const unpackReplies = (bytes: Uint8Array): Map<string, number> => {
  const packed = Buffer.from(bytes);
  const replies = new Map<string, number>();
  for (let at = 0; at < packed.length; at += REPLY_BYTES)
    replies.set(packed.toString("hex", at, at + ID_BYTES), packed.readUInt32BE(at + ID_BYTES));
  return replies;
};

const replyId = (id: string): string =>
  createHash("sha256")
    .update(id)
    .digest("hex")
    .slice(0, ID_BYTES * 2);

/** The replies an hour has counted, each by a short id and its output, so that one read again counts only what it grew by. */
export const packedReplies = customType<{ data: Map<string, number>; driverData: Uint8Array }>({
  dataType: () => "blob",
  fromDriver: unpackReplies,
  toDriver: packReplies,
});

export const PackedReplies = { idOf: replyId };
