import type { AskOf, SoulChange } from "../../../shared/types/asks.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { Asks } from "../asks/store.ts";

export interface SoulFiled extends SoulChange {
  by?: string;
}

// The card's look waits on its canvas, so this files the content alone and the stack leaves the kind undrawn.
const file = ({ by, ...change }: SoulFiled): AskOf<"soul"> => {
  const at = new Date().toISOString();
  const ask: AskOf<"soul"> = {
    id: `soul:${change.key}:${at}`,
    kind: "soul",
    ...filled({ from: by }),
    source: change.key,
    what: `${change.name}'s personality changed`,
    detail: change,
    state: "open",
    at,
  };
  Asks.put(ask);
  return ask;
};

export const SoulNotice = { file };
