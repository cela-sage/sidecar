import type { ShallowRef } from "vue";

export interface Lingering<T> {
  kept: Readonly<ShallowRef<T | undefined>>;
  left: () => void;
}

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
