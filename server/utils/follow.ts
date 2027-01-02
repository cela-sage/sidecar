import type { Place } from "../../shared/types/place.ts";
import type { FollowSource, FollowTarget } from "../../shared/types/review.ts";
import { keyOf } from "./conversation/list/paths.ts";
import { liveEntries } from "./conversation/list/registry.ts";

type Listener = (target: FollowTarget) => void;

export interface Point {
  key?: string;
  place?: Place;
  source: FollowSource;
  text?: string;
}

let target: FollowTarget | undefined;
const listeners = new Set<Listener>();

// Kept after the push, because a clicked notification points before the window it opens has a page listening.
export const followTarget = (): FollowTarget | undefined => {
  return target;
};

export const pointAt = ({ key, ...point }: Point): number => {
  const entry = liveEntries().find((one) => keyOf(one.id) === key);
  target = { at: Date.now(), key, name: entry?.name, ...point };
  for (const listener of listeners) listener(target);
  return listeners.size;
};

export const onFollow = (listener: Listener): (() => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
