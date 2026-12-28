import ARROW from "@cela/design/drawing/arrow?raw";
import { uniq } from "es-toolkit";
import { FRAMED_CHANNEL } from "~~/lib/web/page/protocol";
import STYLE from "~/assets/css/visual.css?inline";
import { WidgetFiles, type WidgetFilesAt } from "./widget-files";

export type VisualKind = "html" | "svg";

export interface VisualLook {
  theme: string;
  who?: string;
}

export interface VisualSource {
  kind: VisualKind;
  look: VisualLook;
  text: string;
  files?: WidgetFilesAt;
  isBare?: boolean;
}

const KINDS = new Set<unknown>(["html", "svg"]);

const isKind = (language: unknown): language is VisualKind => KINDS.has(language);

const policyOf = (files = ""): string =>
  `default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: ${files}; font-src data:; media-src data: ${files}`;

const QUOTED = /sendPrompt\(\s*(['"])((?:\\.|(?!\1).)*)\1\s*\)/;
const ESCAPED = /\\(.)/g;

// A sandboxed document throws on storage, and only a click may send, so a widget on a timer never speaks for the user.
const bridgeOf = ({ isBare = false, look }: Pick<VisualSource, "isBare" | "look">): string => `(() => {
  const CHANNEL = ${JSON.stringify(FRAMED_CHANNEL)};
  const say = (said) => parent.postMessage({ ...said, channel: CHANNEL }, "*");
  const dress = ({ theme, who }) => {
    document.documentElement.setAttribute("data-theme", theme);
    document.documentElement.style.setProperty("--ink-who", who ?? "");
  };
  dress(${JSON.stringify(look)});
  document.documentElement.setAttribute("data-bare", "${isBare}");
  const memory = () => {
    const held = new Map();
    return {
      get length() { return held.size; },
      clear: () => held.clear(),
      getItem: (key) => held.get(String(key)) ?? null,
      key: (at) => [...held.keys()][at] ?? null,
      removeItem: (key) => void held.delete(String(key)),
      setItem: (key, value) => void held.set(String(key), String(value)),
    };
  };
  for (const name of ["localStorage", "sessionStorage"]) Object.defineProperty(window, name, { configurable: true, value: memory() });
  window.sendPrompt = (text) => {
    if (navigator.userActivation.isActive && String(text).trim()) say({ prompt: String(text).trim() });
  };
  const PROMPTED = "[data-prompt],[onclick*=sendPrompt]";
  const NATIVE = "a[*|href],button,input,select,summary,textarea";
  const QUOTED = new RegExp(${JSON.stringify(QUOTED.source)});
  const ESCAPED = new RegExp(${JSON.stringify(ESCAPED.source)}, "g");
  const partOf = (target) => (target instanceof Element ? target.closest(PROMPTED) : null);
  const promptOf = (part) =>
    (part.getAttribute("data-prompt") ?? part.getAttribute("onclick").match(QUOTED)?.[2].replace(ESCAPED, "$1"))?.trim();
  const arm = () => {
    for (const part of document.querySelectorAll(":is([data-prompt],[data-press]):not([tabindex])")) {
      if (part.matches(NATIVE)) continue;
      part.setAttribute("tabindex", "0");
      part.setAttribute("role", "button");
    }
  };
  new MutationObserver(arm).observe(document.documentElement, { attributeFilter: ["data-press", "data-prompt"], childList: true, subtree: true });
  const PICKED = "[data-press]";
  const mark = (picked) => {
    for (const part of document.querySelectorAll(PICKED)) part.setAttribute("aria-pressed", String(part === picked));
  };
  const pick = (part) => {
    if (!navigator.userActivation.isActive) return;
    const { press: name, live, prompt, ...values } = part.dataset;
    mark(part);
    say({ press: { name, values } });
  };
  const pickedOf = (target) => (target instanceof Element ? target.closest(PICKED) : null);
  addEventListener("click", ({ target }) => {
    const part = pickedOf(target);
    if (part) pick(part);
  });
  const follow = (live) => {
    for (const part of document.querySelectorAll("[data-live]")) {
      const text = live[part.dataset.live];
      if (!text) continue;
      const [number] = text.match(/\\d+(?:\\.\\d+)?/) ?? [];
      if (part.textContent !== text) part.textContent = text;
      if (number) document.documentElement.style.setProperty("--now", number);
    }
  };
  addEventListener("click", (event) => {
    const part = partOf(event.target);
    if (!part?.hasAttribute("data-prompt")) return;
    const control = event.target.closest(NATIVE);
    if (control && control !== part && part.contains(control)) return;
    window.sendPrompt(promptOf(part));
  });
  addEventListener("keydown", (event) => {
    const { target } = event;
    if (!(target instanceof Element) || target.matches(NATIVE) || (event.key !== "Enter" && event.key !== " ")) return;
    if (!target.matches("[data-prompt],[data-press]")) return;
    event.preventDefault();
    if (target.matches(PICKED)) pick(target);
    else window.sendPrompt(promptOf(target));
  });
  let hovered = null;
  let focused = null;
  let pointed = null;
  const point = () => {
    const part = hovered ?? focused;
    if (part === pointed) return;
    pointed = part;
    const prompt = part && promptOf(part);
    if (!prompt) return say({ point: false });
    const { x, y, width, height } = part.getBoundingClientRect();
    say({ point: { prompt, x, y, width, height } });
  };
  addEventListener("pointerover", (event) => {
    hovered = partOf(event.target);
    point();
  });
  addEventListener("pointerout", (event) => {
    if (event.relatedTarget) return;
    hovered = null;
    point();
  });
  addEventListener("focusin", (event) => {
    focused = event.target.matches(":focus-visible") ? partOf(event.target) : null;
    point();
  });
  addEventListener("focusout", () => {
    focused = null;
    point();
  });
  addEventListener("message", ({ data, source }) => {
    if (source !== parent || data?.channel !== CHANNEL) return;
    if (data.theme) dress(data);
    if (data.live) follow(data.live);
    if (data.isCleared) mark();
  });
  addEventListener("click", (event) => {
    const anchor = event.target instanceof Element ? event.target.closest("a[*|href]") : null;
    const raw = anchor && (anchor.getAttribute("href") ?? anchor.getAttribute("xlink:href"));
    if (!raw || raw.startsWith("#")) return;
    event.preventDefault();
    const { href } = new URL(raw, document.baseURI);
    if (/^https?:/.test(href)) say({ link: href });
  }, true);
  const holdsOf = () => {
    const parts = [...document.body.children].filter((part) => !part.matches("script,style"));
    if (parts.length === 1 && parts[0].matches(".ink-panel")) return "panel";
    const isStyled = document.querySelectorAll("style").length > 1;
    const isNamed = document.querySelector("[class*=ink-]");
    return isStyled || (!isNamed && document.querySelector("svg,[style]")) ? "own" : "parts";
  };
  addEventListener("DOMContentLoaded", () => {
    let width = 0;
    for (const svg of document.querySelectorAll("body > svg")) {
      const natural = svg.viewBox.baseVal?.width;
      if (natural && !svg.hasAttribute("width")) svg.setAttribute("width", String(natural));
      width = Math.max(width, natural || svg.width.baseVal.value);
    }
    const holds = holdsOf();
    document.documentElement.setAttribute("data-holds", holds);
    say({ holds, width });
    document.body.insertAdjacentHTML("beforeend", ${JSON.stringify(ARROW)});
  });
  let told = 0;
  const measure = () => {
    const height = Math.ceil(document.documentElement.getBoundingClientRect().height);
    if (height !== told) say({ height: (told = height) });
  };
  new ResizeObserver(measure).observe(document.documentElement);
  addEventListener("load", measure);
})();`;

// The policy comes first in the head, since a meta CSP only binds what is parsed after it.
const docOf = ({ files, isBare, kind, look, text }: VisualSource): string => {
  const script = `${bridgeOf({ isBare, look })}${files ? WidgetFiles.scriptOf(files) : ""}`;
  const head = `<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${policyOf(files && WidgetFiles.rootOf(files))}"><style>${STYLE}</style><script>${script}</script>`;
  if (kind === "svg" || !/<html[\s>]/i.test(text))
    return `<!doctype html><html><head>${head}</head><body>${text}</body></html>`;
  if (/<head[\s>]/i.test(text)) return text.replace(/<head[^>]*>/i, (open) => `${open}${head}`);
  return text.replace(/<html[^>]*>/i, (open) => `${open}<head>${head}</head>`);
};

const LIVE = /data-live=(?:"([^"]+)"|'([^']+)')/g;

/** What a drawing follows, by the names its parts give in `data-live`. */
const livesOf = (text: string): string[] =>
  uniq([...text.matchAll(LIVE)].flatMap(([, double, single]) => double ?? single ?? []));

const tipOf = (prompt: string): string => {
  const chars = [...oneLine(prompt)];
  return `Ask: ${chars.length > 60 ? `${chars.slice(0, 59).join("")}…` : chars.join("")}`;
};

export const VisualFrame = { docOf, isKind, livesOf, tipOf };
