import { maxBy, sumBy } from "es-toolkit";
import type { Alike } from "./store.ts";

// A chat from the wrong moment costs more than none, so these leave out every text that isn't clear.
const FAR = 0.36;
const PULL = 10;
const SURE = 0.5;

const pullOf = ({ distance }: Alike): number => Math.exp(-distance * PULL);

/** What the user's text does, such as bring good news, or nothing while its neighbours don't agree. */
export const labelOf = (near: Alike[]): string | undefined => {
  const [closest] = near;
  if (!closest || closest.distance > FAR) return undefined;
  const pulls = [...Map.groupBy(near, ({ label }) => label)].map(([label, some]) => ({
    label,
    pull: sumBy(some, pullOf),
  }));
  const won = maxBy(pulls, ({ pull }) => pull);
  return won && won.pull >= sumBy(near, pullOf) * SURE ? won.label : undefined;
};
