import z from "zod";
import { Refusal } from "../../../lib/refusal.ts";
import type { MemoryKind } from "../../../shared/types/conversation/status.ts";
import { MemoryPart, type MemoryChange, type MemoryLine } from "../../../shared/types/person.ts";
import { Documents } from "../../db/documents.ts";
import { Faces } from "../conversation/list/avatar.ts";
import { Moves } from "../conversation/list/move.ts";
import { Copies, type CopyNote } from "../rule/copy.ts";
import { Seating } from "../team/seating.ts";
import { Choices, type Choice } from "./choices.ts";
import { Fixes } from "./fix.ts";
import { People } from "./people.ts";

export interface MemoryChanged {
  key: string;
  changes: MemoryChange[];
}

const KIND = "memory-by-hand";
const NOTE = "by-hand" as const;

const Untold = z.object({
  at: z.string(),
  was: z.record(z.string(), z.object({ part: z.enum(MemoryPart), text: z.string().optional() })),
});
type Untold = z.infer<typeof Untold>;

const PART: Record<MemoryKind, MemoryPart> = {
  commitment: "promised",
  fact: "learned",
  fix: "learned",
  lesson: "learned",
  trust: "alone",
};

const AS: Record<Exclude<MemoryPart, "chosen">, MemoryKind> = {
  alone: "trust",
  learned: "fact",
  promised: "commitment",
};

const CALLED: Record<MemoryPart, string> = {
  alone: "what you decide alone",
  chosen: "a choice",
  learned: "something you learned",
  promised: "a promise",
};

const chosenOf = ({ id, text, at, by, hand }: Choice): MemoryLine => ({
  id,
  part: "chosen",
  text,
  ...(hand ? { at: hand.at, isByHand: true } : { at, who: Faces.nameOf(Moves.latest(by)) }),
});

const ownOf = (key: string): MemoryLine[] =>
  (People.of(key)?.memory ?? []).map((line): MemoryLine => {
    const { id, text, as, at, hand, source } = line;
    const said = { id, part: PART[as], text };
    if (hand) return { ...said, at: hand.at, isByHand: true };
    return { ...said, at, ...(People.isFiled(line) ? { who: Faces.nameOf(key) } : { source }) };
  });

const of = (given: string): MemoryLine[] => {
  const key = Moves.latest(given);
  const seat = Seating.of(key);
  if (!seat || !Fixes.isKeptBy(key)) throw new Refusal("This agent keeps no memory.", 2);
  return [...Choices.of(seat).map(chosenOf), ...ownOf(key)];
};

const untoldOf = (key: string): Untold | undefined => {
  const untold = Documents.get({ kind: KIND, key, schema: Untold });
  return untold && Copies.held(NOTE, key) !== untold.at ? untold : undefined;
};

const change = ({ key: given, changes }: MemoryChanged): MemoryLine[] => {
  const key = Moves.latest(given);
  const before = new Map(of(key).map((line) => [line.id, line]));
  const seat = Seating.of(key);
  const chosen = changes.filter(({ part }) => part === "chosen");
  const own = changes.flatMap(({ part, ...one }) => (part === "chosen" ? [] : [{ ...one, as: AS[part] }]));
  if (own.length) People.amend({ key, changes: own });
  if (seat && chosen.length) Choices.amend({ key, seat, changes: chosen });
  const was = Object.fromEntries(changes.map(({ id, part }) => [id, { part, text: before.get(id)?.text }]));
  const value: Untold = { at: new Date().toISOString(), was: { ...was, ...untoldOf(key)?.was } };
  Documents.put({ kind: KIND, key, value });
  return of(key);
};

interface Step {
  part: MemoryPart;
  was?: string;
  now?: string;
}

const stepOf = ({ part, was, now }: Step): string[] => {
  if (was === now) return [];
  if (!now) return [`- took out ${CALLED[part]}: ${was}`];
  return [was ? `- changed ${CALLED[part]}: “${was}” is now “${now}”` : `- added ${CALLED[part]}: ${now}`];
};

/** What the user changed by hand since the agent last heard, which its own chat may still say the old way. */
const noteOf = (key: string): CopyNote | undefined => {
  const untold = untoldOf(key);
  if (!untold) return undefined;
  const now = new Map(of(key).map(({ id, text }) => [id, text]));
  const steps = Object.entries(untold.was).flatMap(([id, { part, text: was }]) =>
    stepOf({ part, was, now: now.get(id) }),
  );
  if (!steps.length) return undefined;
  const text = [
    "The user changed your memory by hand:",
    steps.join("\n"),
    "Go by it from now on, whatever your chat said before. A promise they took out is off, and what you no longer decide alone you ask them about again. Don't bring it up, and answer the message beside it as you would without this note.",
  ].join("\n\n");
  return { kind: NOTE, hash: untold.at, text };
};

export const Memories = { change, noteOf, of };
