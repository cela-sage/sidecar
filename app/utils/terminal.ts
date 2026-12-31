import type { ITheme } from "@xterm/xterm";
import { isSearchKey, kOf } from "~~/lib/web/page/keys";

const themeOf = (el: HTMLElement): ITheme => {
  const style = getComputedStyle(el);
  const token = (name: string): string => style.getPropertyValue(`--${name}`).trim();
  return {
    background: token("surface"),
    foreground: token("ink"),
    cursor: token("ink"),
    cursorAccent: token("surface"),
    selectionBackground: `${token("ink")}33`,
    black: token("surface-raised"),
    brightBlack: token("ink-tertiary"),
    red: token("danger"),
    brightRed: token("danger"),
    green: token("success"),
    brightGreen: token("success"),
    yellow: token("code-number"),
    brightYellow: token("code-number"),
    blue: token("code-function"),
    brightBlue: token("code-function"),
    magenta: token("code-keyword"),
    brightMagenta: token("code-keyword"),
    cyan: token("code-type"),
    brightCyan: token("code-type"),
    white: token("ink-secondary"),
    brightWhite: token("ink"),
  };
};

// The dock's own keys, which the shell would otherwise also receive as an escape sequence.
const isDockKey = (event: KeyboardEvent): boolean =>
  (event.altKey && event.key === "F12") ||
  (event.metaKey && event.key.toLowerCase() === "t") ||
  isSearchKey(event) ||
  kOf(event) === "prompt";

// What a terminal answers by itself to a program that asks about it, or about its focus.
const REPORT = /^\x1b(\[[?>]?[\d;]*[IORcn]|[P\]])/;

const isReport = (data: string): boolean => REPORT.test(data);

const socketUrl = (path: string): string => {
  const url = new URL(path, location.href);
  url.protocol = location.protocol === "https:" ? "wss:" : "ws:";
  return url.toString();
};

export const TerminalPage = { isDockKey, isReport, socketUrl, themeOf };
