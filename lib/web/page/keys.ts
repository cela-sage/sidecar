import type { FindKey } from "./protocol.ts";

export const findOf = (event: KeyboardEvent): FindKey | undefined => {
  if (!(event.metaKey || event.ctrlKey) || event.altKey) return undefined;
  const key = event.key.toLowerCase();
  if (key === "f" && !event.shiftKey) return "find";
  if (key === "g") return event.shiftKey ? "find-previous" : "find-next";
  return undefined;
};

// By the key's place too, since a layout that types [ with ⌥ never reports "[" under ⌘.
export const stepOf = (event: KeyboardEvent): -1 | 1 | undefined => {
  if (!(event.metaKey || event.ctrlKey) || event.shiftKey || event.altKey) return undefined;
  if (event.key === "[" || event.code === "BracketLeft") return -1;
  if (event.key === "]" || event.code === "BracketRight") return 1;
  return undefined;
};

export const isSearchKey = (event: KeyboardEvent): boolean => {
  return (event.metaKey || event.ctrlKey) && event.shiftKey && !event.altKey && event.key.toLowerCase() === "f";
};

export const isAddressKey = (event: KeyboardEvent): boolean => {
  return (event.metaKey || event.ctrlKey) && !event.shiftKey && !event.altKey && event.key.toLowerCase() === "l";
};

// Shift alone tells the two apart, so ⌘K never comments and ⌘⇧K never opens the quick prompt.
export const kOf = (event: KeyboardEvent): "prompt" | "comment" | undefined => {
  if (!(event.metaKey || event.ctrlKey) || event.altKey || event.key.toLowerCase() !== "k") return undefined;
  return event.shiftKey ? "comment" : "prompt";
};
