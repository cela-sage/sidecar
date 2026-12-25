import type { Helper, HelperPhase } from "../types/helper.ts";

/** `texted` is anyone's words in its thread, and `seen` the user having read the result. */
export type HelperEvent = "texted" | "done" | "seen";

const NEXT: Record<HelperEvent, Record<HelperPhase, HelperPhase>> = {
  texted: { working: "working", done: "working", home: "working" },
  done: { working: "done", done: "done", home: "home" },
  seen: { working: "working", done: "home", home: "home" },
};

const next = (from: HelperPhase, event: HelperEvent): HelperPhase => NEXT[event][from];

const isHome = ({ phase }: Pick<Helper, "phase">): boolean => phase === "home";

/** The conversation on the job now, or the last one that was. */
const keyOf = ({ keys }: Pick<Helper, "keys">): string => keys.at(-1) ?? "";

/** The conversations with nothing left to do, so only what they sent is kept. */
const goneOf = (helper: Pick<Helper, "keys" | "phase">): string[] =>
  isHome(helper) ? helper.keys : helper.keys.slice(0, -1);

export const HelperJob = { goneOf, isHome, keyOf, next };
