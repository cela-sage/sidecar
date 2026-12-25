import { randomInt } from "node:crypto";
import z from "zod";
import { Refusal } from "../../../../lib/refusal.ts";
import { Documents } from "../../../db/documents.ts";
import type { AgentFace, Moved } from "../../../../shared/types/conversation/status.ts";
import { GivenNames } from "../../../../shared/utils/conversation/given-name.ts";
import { filled } from "../../../../shared/utils/filled.ts";
import { People } from "../../person/people.ts";

export interface RenameInput {
  key: string;
  name: string;
}

export interface DrawInput {
  key: string;
  project: string;
  name?: string;
}

const WORD = /^[\p{L}\p{N}_-]{1,24}$/u;
const HELD = new Set(["all", "boss", "you"]);

const Line = z.object({
  key: z.string(),
  project: z.string(),
  name: z.string().min(1),
  born: z.string().optional(),
  removed: z.boolean().default(false),
});

type Drawn = z.infer<typeof Line>;

const KIND = "face";

const drawn = (): Map<string, Drawn> => new Map(Documents.all(KIND, Line).map(({ key, value }) => [key, value]));

const faceOf = ({ name, born }: Drawn): AgentFace => ({ name, ...filled({ born }) });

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
  if (had) return faceOf(had);
  const bucket = project.toLowerCase();
  const held = [...all.values()].filter((one) => one.project === bucket && !one.removed);
  const face = { name: nameFor(new Set(held.map((one) => one.name.toLowerCase())), name) };
  write({ key, project: bucket, ...face, removed: false });
  People.mint(key);
  return face;
};

/** Gives an agent another name, one word an @ can reach that nobody else in its project holds. */
const rename = ({ key, name }: RenameInput): AgentFace => {
  const faces = drawn();
  const had = faces.get(key);
  if (!had || had.removed) throw new Refusal("this conversation is no agent, so it has no name to change", 2);
  if (!WORD.test(name)) throw new Refusal("a name is one word, so an @ can reach it", 2);
  const word = name.toLowerCase();
  const holder = [...faces].find(
    ([other, one]) => other !== key && one.project === had.project && !one.removed && one.name.toLowerCase() === word,
  );
  if (holder || HELD.has(word)) throw new Refusal(`${name} is taken in this project, so pick another name`, 2);
  const now = { ...had, name, born: had.born ?? had.name };
  Documents.put({ kind: KIND, key, value: now });
  return faceOf(now);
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

const all = (): Map<string, AgentFace> => new Map([...drawn()].map(([key, one]) => [key, faceOf(one)]));

const nameOf = (key: string): string => Documents.get({ kind: KIND, key, schema: Line })?.name ?? key;

const names = (): Record<string, string> => Object.fromEntries([...drawn()].map(([key, { name }]) => [key, name]));

export const Faces = { all, carry, draw, free, nameOf, names, rename };
