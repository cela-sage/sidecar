import type { LookEyes, LookShape } from "../../types/look.ts";

/** Eyes that look alike stand apart here, since a picker offers the ones that follow an agent's own. */
const EYES = [
  "half",
  "one",
  "round",
  "specs",
  "keen",
  "tall",
  "band",
  "bead",
  "kind",
  "odd",
  "square",
] as const satisfies readonly LookEyes[];

const SHAPES = [
  "ball",
  "egg",
  "loaf",
  "triangle",
  "bean",
  "pebble",
  "pill",
  "hex",
  "clover",
  "drop",
  "shield",
] as const satisfies readonly LookShape[];

export const LookParts = { EYES, SHAPES };
