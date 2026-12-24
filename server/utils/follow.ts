import type { FollowSource, FollowTarget } from "../../shared/types/review.ts";
import { keyOf } from "./conversation/list/paths.ts";
import { liveEntries } from "./conversation/list/registry.ts";

type Listener = (target: FollowTarget) => void;

export interface Point {
  face?: string;
  key: string;
  slug?: string;
  source: Exclude<FollowSource, "none">;
}

let target: FollowTarget | undefined;
const listeners = new Set<Listener>();

// Kept after the push, because `sidecar open` points before the app it just launched has a page listening.
export const followTarget = (): FollowTarget | undefined => {
  return target;
};

export const pointAt = ({ face, key, slug, source }: Point): number => {
  const entry = liveEntries().find((one) => keyOf(one.id) === key);
  target = { at: Date.now(), face, key, name: entry?.name, slug, source };
  for (const listener of listeners) listener(target);
  return listeners.size;
};

export const onFollow = (listener: Listener): (() => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
