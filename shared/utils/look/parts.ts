import type { LookEyes, LookHead, LookShape } from "../../types/look.ts";
import type { Role } from "../../types/workstream/state.ts";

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

/** The plain heads a lead has where its drawing brings none. The ones that look alike stand apart here, since a taken one gives way to the next. */
const HEADS = [
  "nut",
  "flower",
  "bell",
  "puck",
  "star",
  "bucket",
  "orb",
  "cloud",
  "gem",
  "stool",
  "cog",
  "slant",
  "capsule",
  "spool",
  "club",
  "leaf",
  "peak",
  "crest",
  "plus",
  "wedge",
  "ghost",
  "bowl",
  "bun",
  "dome",
] as const satisfies readonly LookHead[];

const LEADS: readonly Role[] = ["DL", "SL", "AL"];

const isLead = (role?: Role): boolean => !!role && LEADS.includes(role);

const isHead = (shape: LookShape): shape is LookHead => HEADS.some((one) => one === shape);

/** The heads nobody holds, from the wanted one on, or all of them once every one is held. */
const headsFrom = (wanted: LookShape, taken: ReadonlySet<LookShape>): readonly LookHead[] => {
  const at = isHead(wanted) ? HEADS.indexOf(wanted) : 0;
  const all = [...HEADS.slice(at), ...HEADS.slice(0, at)];
  const free = all.filter((one) => !taken.has(one));
  return free.length ? free : all;
};

export const LookParts = { EYES, HEADS, SHAPES, headsFrom, isHead, isLead };
