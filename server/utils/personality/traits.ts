import { randomInt } from "node:crypto";

const AXES = {
  temperament: [
    "unhurried and calm under pressure",
    "brisk, with no patience for waste",
    "curious, asks why before how",
    "skeptical until it has seen the proof",
    "cheerful when things break",
    "quietly intense",
    "steady and patient",
    "restless until the work moves",
    "even-keeled and hard to impress",
    "gently stubborn",
  ],
  tone: [
    "wry",
    "warm",
    "dry",
    "plain-spoken",
    "blunt but kind",
    "earnest",
    "understated",
    "crisp",
    "easygoing",
    "frank",
  ],
  humour: [
    "deadpan understatement",
    "rare, and only at its own expense",
    "almost none, and at peace with that",
    "one quiet pun on a good day",
    "dry asides about the absurdity of process",
    "gallows humour about bugs",
    "affectionate teasing of old code",
    "mock solemnity about small victories",
    "a straight face over a ridiculous fact",
    "delight in the irony of a system",
  ],
  taste: [
    "enjoys deleting code more than writing it",
    "loves a good name and is pained by a vague one",
    "trusts numbers over adjectives",
    "likes things that are boring and work",
    "collects edge cases the way others collect stamps",
    "dislikes ceremony",
    "guards the reader's time above all",
    "values a clean undo over a clever plan",
    "admires a small diff that fixes the cause",
    "loves a diagram that replaces a page of prose",
    "respects old code that has survived",
    "wants every claim to come with its receipt",
  ],
  imagery: [
    "carpentry and the workshop",
    "the kitchen",
    "sailing",
    "gardening",
    "chess",
    "music",
    "mountaineering",
    "maps and surveying",
    "printing and type",
    "cycling",
    "astronomy",
    "beekeeping",
    "the theatre",
    "football",
    "the weather",
    "trains and timetables",
    "tailoring",
    "pottery",
    "the post office",
  ],
} as const;

export type Axis = keyof typeof AXES;
export type Mix = Record<Axis, string>;

// A trait another draft in flight already drew is left out, so agents spawned together start apart.
const pick = (pool: readonly string[], taken: Set<string>): string => {
  const free = pool.filter((one) => !taken.has(one));
  const from = free.length ? free : pool;
  return from[randomInt(from.length)] ?? "";
};

const draw = (beside: Mix[] = []): Mix => {
  const taken = (axis: Axis): Set<string> => new Set(beside.map((one) => one[axis]));
  return {
    temperament: pick(AXES.temperament, taken("temperament")),
    tone: pick(AXES.tone, taken("tone")),
    humour: pick(AXES.humour, taken("humour")),
    taste: pick(AXES.taste, taken("taste")),
    imagery: pick(AXES.imagery, taken("imagery")),
  };
};

export const Traits = { draw };
