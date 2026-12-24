import type { ShallowRef } from "vue";

export interface Lingering<T> {
  /** What is open, or what was until it has left the screen. */
  kept: Readonly<ShallowRef<T | undefined>>;
  left: () => void;
}

/** Keeps what closes mounted while it leaves, for a page that empties the moment it unmounts. */
export const useLingering = <T>(open: () => T | undefined): Lingering<T> => {
  const kept = shallowRef(open());
  watch(open, (now) => {
    if (now) kept.value = now;
  });
  const left = (): void => {
    kept.value = open();
  };
  return { kept, left };
};
