import { randomInt } from "node:crypto";
import z from "zod";
import { Documents } from "../../../db/documents.ts";
import type { AgentFace, Moved } from "../../../../shared/types/conversation/status.ts";
import { GivenNames } from "../../../../shared/utils/conversation/given-name.ts";
import { People } from "../../person/people.ts";

export interface DrawInput {
  key: string;
  project: string;
  name?: string;
}

const ICONS = 64;

const Line = z.object({
  key: z.string(),
  project: z.string(),
  name: z.string().min(1),
  icon: z
    .number()
    .int()
    .min(0)
    .max(ICONS - 1),
  removed: z.boolean().default(false),
});

type Drawn = z.infer<typeof Line>;

const KIND = "face";

const drawn = (): Map<string, Drawn> => new Map(Documents.all(KIND, Line).map(({ key, value }) => [key, value]));

const nameFor = (taken: Set<string>, wanted?: string): string => {
  const free = GivenNames.free(taken);
  if (wanted && GivenNames.has(wanted) && !taken.has(wanted.toLowerCase())) return wanted;
  const picked = free[randomInt(free.length)];
  if (!picked) throw new Error("no name is free");
  return picked;
};

// The first face drawn for a key stands, so a draw holds even when two callers race.
const write = (one: Drawn): void => Documents.claim({ kind: KIND, key: one.key, value: one });

const draw = ({ key, project, name }: DrawInput): AgentFace => {
  const all = drawn();
  const had = all.get(key);
  if (had) return { name: had.name, icon: had.icon };
  const bucket = project.toLowerCase();
  const held = [...all.values()].filter((one) => one.project === bucket && !one.removed);
  const face = { name: nameFor(new Set(held.map((one) => one.name.toLowerCase())), name), icon: randomInt(ICONS) };
  write({ key, project: bucket, ...face, removed: false });
  People.mint(key);
  return face;
};

// The face stays so the removed agent's old posts keep their author, and only its name goes back to the pool.
const free = (key: string): void => {
  const had = drawn().get(key);
  if (had && !had.removed) Documents.put({ kind: KIND, key, value: { ...had, removed: true } });
};

// The new key holds the name from here on, so the old one stops counting as a second holder.
const carry = ({ from, to }: Moved): void => {
  const all = drawn();
  const had = all.get(from);
  if (had && !all.has(to)) write({ ...had, key: to, removed: false });
  free(from);
};

const all = (): Map<string, AgentFace> => new Map([...drawn()].map(([key, { name, icon }]) => [key, { name, icon }]));

const nameOf = (key: string): string => Documents.get({ kind: KIND, key, schema: Line })?.name ?? key;

export const Faces = { all, carry, draw, free, nameOf };
