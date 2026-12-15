import { isTyping } from "./blocks.ts";
import type { FindKey, WebKey } from "./protocol.ts";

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

/** `prevent` is the sidecar's press, `after` goes to the page's own handler first, `pass` keeps the page's default too. */
export interface Press {
  key: WebKey;
  take: "after" | "pass" | "prevent";
}

const prevent = (key: WebKey): Press => ({ key, take: "prevent" });

// A site's own search, as Docs has, keeps ⌘F, and its own dialog keeps Escape, so those wait on the page.
export const pressOf = (event: KeyboardEvent, { armed }: { armed: boolean }): Press | undefined => {
  const meta = event.metaKey || event.ctrlKey;
  const typing = isTyping(event.target);
  const by = typing ? undefined : stepOf(event);
  const find = findOf(event);
  const bare = !meta && !event.altKey && !typing && !event.repeat;
  const letter = event.key.toLowerCase();
  if (event.key === "Alt") return { key: "wide", take: "pass" };
  if (by) return prevent(by < 0 ? "back" : "forward");
  if (isAddressKey(event)) return prevent("address");
  if (isSearchKey(event)) return prevent("search");
  if (find) return { key: find, take: "after" };
  const k = kOf(event);
  if (k) return prevent(k);
  if (meta && letter === "r") return prevent("reload");
  if (meta && !typing && event.key === "Backspace") return { key: "remove", take: "pass" };
  if (meta && !event.shiftKey && !typing && letter === "z") return { key: "undo", take: "pass" };
  if (event.key === "Escape") return armed ? prevent("escape") : { key: "escape", take: "after" };
  if (bare && letter === "c") return { key: "hold", take: "pass" };
  if (bare && letter === "f") return { key: "full", take: "pass" };
  return undefined;
};
