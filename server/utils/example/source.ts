import { createHash } from "node:crypto";
import { ASKS, MOODS, TALK } from "./moment/index.ts";
import type { ExampleChat, Moments } from "./types.ts";

export interface ExampleLine extends ExampleChat {
  label: string;
}

const MOMENTS: Moments = { ...ASKS, ...TALK, ...MOODS };

const all = (): ExampleLine[] =>
  Object.entries(MOMENTS).flatMap(([label, { alike, chats }]) => [
    ...chats.map((one) => ({ label, ...one })),
    ...alike.map((said) => ({ label, said })),
  ]);

const digestOf = (lines: ExampleLine[]): string => createHash("sha1").update(JSON.stringify(lines)).digest("hex");

export const ExampleSource = { all, digestOf };
