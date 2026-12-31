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

const eachOf = (verb: string, { all, left }: { all: number; left: number }): string => {
  if (left === all) return all === 1 ? `${verb} it` : `${verb} all ${all}`;
  return left === 1 ? `${verb} the last one` : `${verb} the other ${left}`;
};

const verbOf = (act: PressAction["act"]): string => TICKET[act].go.replace(/ it$/, "");

const allOf = ({ acts, left }: PressAllOptions): string => {
  const [act, ...others] = uniq(acts);
  return eachOf(act && !others.length && act !== "review" ? verbOf(act) : "Do", { all: acts.length, left });
};

const handAllOf = (all: number, left: number): string => eachOf("Hand over", { all, left });

const instead = (asks: string): string => `You answered “${asks}” instead`;

export const PressSays = { HAND, NO, TICKET, allOf, handAllOf, instead, verbOf };
