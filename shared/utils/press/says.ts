import { uniq } from "es-toolkit";
import type { PressAct } from "../../types/press.ts";
import type { PressAction } from "./card.ts";

export interface PressAllOptions {
  acts: PressAction["act"][];
  left: number;
}

const NO = "Not now";
const HAND = "Hand it over";

const TICKET: Record<PressAction["act"], Record<PressAct, string>> = {
  close: { go: "Close it", no: NO },
  create: { go: "Create it", no: NO },
  decide: { go: "Decide it", no: NO },
  hire: { go: "Approve it", no: "Refuse it" },
  review: { go: "It passes", no: "Send it back" },
  start: { go: "Start it", no: NO },
};

const verbIn = (does: string): string => does.replace(/ it\b/, "");

const eachOf = (does: string, { all, left }: { all: number; left: number }): string => {
  const verb = verbIn(does);
  if (left === all) return all === 1 ? does : `${verb} all ${all}`;
  return left === 1 ? `${verb} the last one` : `${verb} the other ${left}`;
};

const verbOf = (act: PressAction["act"]): string => verbIn(TICKET[act].go);

const allOf = ({ acts, left }: PressAllOptions): string => {
  const [act, ...others] = uniq(acts);
  return eachOf(act && !others.length && act !== "review" ? TICKET[act].go : "Do it", { all: acts.length, left });
};

const handAllOf = (all: number, left: number): string => eachOf(HAND, { all, left });

const instead = (asks: string): string => `You answered “${asks}” instead`;

export const PressSays = { HAND, NO, TICKET, allOf, handAllOf, instead, verbOf };
