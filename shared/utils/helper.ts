import type { Helper, HelperPhase } from "../types/helper.ts";

/**
 * `texted` is anyone's words in its thread, `stopped` and `resumed` its own turn ending and going on, `seen` the user
 * having read the result, and `dismissed` somebody sending it home.
 */
export type HelperEvent = "texted" | "stopped" | "resumed" | "done" | "seen" | "dismissed";

const NEXT: Record<HelperEvent, Record<HelperPhase, HelperPhase>> = {
  texted: { working: "working", waiting: "working", done: "working", home: "working" },
  stopped: { working: "waiting", waiting: "waiting", done: "done", home: "home" },
  resumed: { working: "working", waiting: "working", done: "done", home: "home" },
  done: { working: "done", waiting: "done", done: "done", home: "home" },
  seen: { working: "working", waiting: "waiting", done: "home", home: "home" },
  dismissed: { working: "home", waiting: "home", done: "home", home: "home" },
};

const next = (from: HelperPhase, event: HelperEvent): HelperPhase => NEXT[event][from];

const isHome = ({ phase }: Pick<Helper, "phase">): boolean => phase === "home";

/** Its job is not done yet, whether it works or waits. */
const isOpen = ({ phase }: Pick<Helper, "phase">): boolean => phase === "working" || phase === "waiting";

/** The conversation on the job now, or the last one that was. */
const keyOf = ({ keys }: Pick<Helper, "keys">): string => keys.at(-1) ?? "";

/** The conversations with nothing left to do, so only what they sent is kept. */
const goneOf = (helper: Pick<Helper, "keys" | "phase">): string[] =>
  isHome(helper) ? helper.keys : helper.keys.slice(0, -1);

const SPLITS = ["EA", "PL"] as const;
export type SplitRole = (typeof SPLITS)[number];

/** Chief of Staff and the Project Leads split little ones off themselves. */
const splits = (who?: string): who is SplitRole => SPLITS.some((one) => one === who);

export const HelperJob = { goneOf, isHome, isOpen, keyOf, next, splits };
