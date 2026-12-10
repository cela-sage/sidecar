import type { ITheme } from "@xterm/xterm";
import { isSearchKey, kOf } from "~~/lib/web/page/keys";

const themeOf = (el: HTMLElement, background = "raised"): ITheme => {
  const style = getComputedStyle(el);
  const token = (name: string): string => style.getPropertyValue(`--${name}`).trim();
  return {
    background: token(background),
    foreground: token("ink"),
    cursor: token("primary"),
    cursorAccent: token(background),
    selectionBackground: token("primary-soft"),
    black: token("sunken"),
    brightBlack: token("subtle"),
    red: token("error"),
    brightRed: token("error"),
    green: token("success"),
    brightGreen: token("success"),
    yellow: token("warning"),
    brightYellow: token("warning"),
    blue: token("info"),
    brightBlue: token("info"),
    magenta: token("accent"),
    brightMagenta: token("primary"),
    cyan: token("primary-deep"),
    brightCyan: token("primary-deep"),
    white: token("muted"),
    brightWhite: token("ink"),
  };
};

// The dock's own keys, which the shell would otherwise also receive as an escape sequence.
const isDockKey = (event: KeyboardEvent): boolean =>
  (event.altKey && event.key === "F12") ||
  (event.metaKey && event.key.toLowerCase() === "t") ||
  isSearchKey(event) ||
  kOf(event) === "prompt";

const socketUrl = (id: string): string => {
  const url = new URL(`/api/dock/${encodeURIComponent(id)}`, location.href);
  url.protocol = location.protocol === "https:" ? "wss:" : "ws:";
  return url.toString();
};

export const TerminalPage = { isDockKey, socketUrl, themeOf };
