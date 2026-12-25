import type { Shortcut } from "./registry";

/** The keys that move a choice along a list: the arrows, and J and K. */
export const stepKeys = (step: (by: number) => void): Record<"ArrowDown" | "ArrowUp" | "J" | "K", Shortcut> => ({
  ArrowDown: { repeat: true, run: () => step(1) },
  ArrowUp: { repeat: true, run: () => step(-1) },
  J: { repeat: true, run: () => step(1) },
  K: { repeat: true, run: () => step(-1) },
});
