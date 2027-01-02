import z from "zod";
import { filled } from "../../../shared/utils/filled.ts";
import { sqlite } from "../../db/index.ts";
import { readRows } from "../search/rows.ts";
import { Vectors } from "../search/vectors.ts";
import type { ExampleLine } from "./source.ts";
import type { ExampleChat } from "./types.ts";

const AlikeRow = z.object({ label: z.string(), distance: z.number() });
const ChatRow = AlikeRow.extend({ said: z.string(), reply: z.string(), reaction: z.string() });

export type Alike = z.infer<typeof AlikeRow>;

export type NearChat = Alike & ExampleChat;

export interface ReadLine extends ExampleLine {
  vector: Float32Array;
}

interface NearAsk {
  vector: Float32Array;
  k: number;
}

interface ChatsAsk extends NearAsk {
  label?: string;
}

interface RefillOptions {
  dimensions: number;
  lines: ReadLine[];
}

const refill = ({ dimensions, lines }: RefillOptions): void => {
  sqlite().exec(`
    DROP TABLE IF EXISTS example_vectors;
    CREATE VIRTUAL TABLE example_vectors USING vec0(
      embedding float[${dimensions}] distance_metric=cosine,
      label text, is_chat integer, +said text, +reply text, +reaction text
    )`);
  const insert = sqlite().prepare(
    "INSERT INTO example_vectors(embedding, label, is_chat, said, reply, reaction) VALUES (?, ?, ?, ?, ?, ?)",
  );
  for (const { label, reaction = "", reply = "", said, vector } of lines)
    insert.run(Vectors.blobOf(vector), label, BigInt(reply || reaction ? 1 : 0), said, reply, reaction);
};

const alike = ({ vector, k }: NearAsk): Alike[] =>
  readRows({
    query: "alike",
    sql: "SELECT label, distance FROM example_vectors WHERE embedding MATCH ? AND k = ? ORDER BY distance",
    params: [Vectors.blobOf(vector), k],
    schema: AlikeRow,
  });

const chats = ({ vector, k, label }: ChatsAsk): NearChat[] =>
  readRows({
    query: "chat",
    sql: `SELECT label, said, reply, reaction, distance FROM example_vectors
       WHERE embedding MATCH ? AND k = ? AND is_chat = 1 ${label ? "AND label = ?" : ""} ORDER BY distance`,
    params: [Vectors.blobOf(vector), k, ...(label ? [label] : [])],
    schema: ChatRow,
  }).map(({ reply, reaction, ...one }) => ({ ...one, ...filled({ reply, reaction }) }));

export const ExampleStore = { alike, chats, refill };
