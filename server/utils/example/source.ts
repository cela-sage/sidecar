import { createHash } from "node:crypto";
import { ASKS, MOODS, TALK } from "./moment/index.ts";
import { DISCORD, UBUNTU, VIDEOS } from "./people/index.ts";
import type { ExampleChat, Moments, Talk } from "./types.ts";

export interface ExampleLine extends ExampleChat {
  label: string;
}

const MOMENTS: Moments = { ...ASKS, ...TALK, ...MOODS };
const PEOPLE: Talk[] = [DISCORD, UBUNTU, VIDEOS];

const real = (): ExampleLine[] =>
  PEOPLE.flatMap((talk) =>
    Object.entries(talk).flatMap(([label, chats]) => chats.map(([said, reply]) => ({ label, said, reply }))),
  );

const ours = (): ExampleLine[] =>
  Object.entries(MOMENTS).flatMap(([label, { alike, chats }]) => [
    ...chats.map((one) => ({ label, ...one })),
    ...alike.map((said) => ({ label, said })),
  ]);

const all = (): ExampleLine[] => [...real(), ...ours()];

const digestOf = (lines: ExampleLine[]): string => createHash("sha1").update(JSON.stringify(lines)).digest("hex");

export const ExampleSource = { all, digestOf };
