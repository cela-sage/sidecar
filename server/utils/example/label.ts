import { maxBy, sumBy } from "es-toolkit";
import type { Alike } from "./store.ts";

const FAR = 0.36;
const PULL = 10;
const SURE = 0.5;
const NEAR = 0.35;

interface Near {
  label: string;
  distance: number;
}

interface Fitting<Chat> {
  label?: string;
  chats: Chat[];
}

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

/** Any chat of a moment that is clear, and only the closest ones while it isn't, never a joke that may land on bad news. */
export const fitting = <Chat extends Near>({ label, chats }: Fitting<Chat>): Chat[] =>
  label ? chats : chats.filter((one) => one.distance <= NEAR && one.label !== "joke");
