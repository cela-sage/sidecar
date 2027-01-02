import { setTimeout as wait } from "node:timers/promises";
import z from "zod";
import { Env } from "../../../lib/env.ts";
import { Plain } from "../../../shared/utils/plain.ts";
import { Documents } from "../../db/documents.ts";
import { Meaning } from "../search/meaning.ts";
import { Vectors } from "../search/vectors.ts";
import { fitting, labelOf } from "./label.ts";
import { noteOf } from "./note.ts";
import { ExampleSource } from "./source.ts";
import { ExampleStore, type ReadLine } from "./store.ts";
import type { ExampleChat } from "./types.ts";

interface Said {
  key: string;
  text: string;
}

const KIND = "example-index";
const STAMP = "stamp";
const NEIGHBOURS = 9;
const GIVEN = 2;
const KEPT = 24;
const LONGEST = 240;

const given = new Map<string, string[]>();
const going = new Map<string, Promise<string | undefined>>();
let isReady = false;

const fill = async (): Promise<void> => {
  const { dimensions, name } = Meaning.model();
  const lines = ExampleSource.all();
  const stamp = `${name} ${dimensions} ${ExampleSource.digestOf(lines)}`;
  await Vectors.load();
  if (Documents.get({ kind: KIND, key: STAMP, schema: z.string() }) !== stamp) {
    const read: ReadLine[] = [];
    for (const one of lines) read.push({ ...one, vector: await Meaning.read(one.said) });
    ExampleStore.refill({ dimensions, lines: read });
    Documents.put({ kind: KIND, key: STAMP, value: stamp });
  }
  isReady = true;
};

const start = (): void => void fill().catch((error: unknown) => console.error("[example] no chats to show", error));

// The model reads English, so a text in another script lands beside chats that have nothing to do with it.
const isReadable = (said: string): boolean => said.length <= LONGEST && /\p{Script=Latin}/u.test(said);

const closest = async (said: string): Promise<ExampleChat[]> => {
  const vector = await Meaning.read(said);
  const label = labelOf(ExampleStore.alike({ vector, k: NEIGHBOURS }));
  return fitting({ label, chats: ExampleStore.chats({ vector, k: NEIGHBOURS, label }) });
};

const find = async ({ key, text }: Said): Promise<string | undefined> => {
  const said = Plain.of(text);
  if (!isReady || !isReadable(said)) return undefined;
  const chats = await Promise.race([closest(said), wait(Env.message.exampleMs, [])]);
  const seen = given.get(key) ?? [];
  const fresh = chats.filter((one) => !seen.includes(one.said)).slice(0, GIVEN);
  if (!fresh.length) return undefined;
  given.set(key, [...fresh.map((one) => one.said), ...seen].slice(0, KEPT));
  return noteOf(fresh);
};

const after = async (before: Promise<unknown> | undefined, said: Said): Promise<string | undefined> => {
  await before;
  return find(said);
};

/** One at a time for a conversation, so a text never leaves before the one written ahead of it. */
const beside = (said: Said): Promise<string | undefined> => {
  const { key } = said;
  const mine = after(going.get(key), said)
    .catch((error: unknown) => {
      console.error(`[example] ${key} gets its text without one`, error);
      return undefined;
    })
    .finally(() => going.get(key) === mine && going.delete(key));
  going.set(key, mine);
  return mine;
};

export const Examples = { beside, start };
