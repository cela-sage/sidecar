import { FRAMED_CHANNEL } from "~~/lib/web/page/protocol";

export type VisualKind = "html" | "svg";

export interface VisualSource {
  kind: VisualKind;
  text: string;
  theme: string;
}

const KINDS = new Set<unknown>(["html", "svg"]);

const isKind = (language: unknown): language is VisualKind => KINDS.has(language);

const POLICY =
  "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:; media-src data:";

const BASE = `:root{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}
html,body{margin:0;overflow:hidden;background:transparent}
body{font:14px/1.5 ui-sans-serif,system-ui,-apple-system,sans-serif;color:CanvasText}
svg{display:block;max-width:100%;height:auto}`;

// A sandboxed document throws on storage, and only a click may send, so a widget on a timer never speaks for the user.
const bridgeOf = (theme: string): string => `(() => {
  const CHANNEL = ${JSON.stringify(FRAMED_CHANNEL)};
  const say = (said) => parent.postMessage({ ...said, channel: CHANNEL }, "*");
  const stamp = (theme) => document.documentElement.setAttribute("data-theme", theme);
  stamp(${JSON.stringify(theme)});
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
  addEventListener("message", ({ data, source }) => {
    if (source === parent && data?.channel === CHANNEL && data.theme) stamp(data.theme);
  });
  addEventListener("click", (event) => {
    const anchor = event.target instanceof Element ? event.target.closest("a[href]") : null;
    if (!anchor || anchor.getAttribute("href").startsWith("#")) return;
    event.preventDefault();
    if (/^https?:/.test(anchor.href)) say({ link: anchor.href });
  }, true);
  let told = 0;
  const measure = () => {
    const height = Math.ceil(document.documentElement.getBoundingClientRect().height);
    if (height !== told) say({ height: (told = height) });
  };
  new ResizeObserver(measure).observe(document.documentElement);
  addEventListener("load", measure);
})();`;

// The policy comes first in the head, since a meta CSP only binds what is parsed after it.
const docOf = ({ kind, text, theme }: VisualSource): string => {
  const head = `<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${POLICY}"><style>${BASE}</style><script>${bridgeOf(theme)}</script>`;
  if (kind === "svg" || !/<html[\s>]/i.test(text)) return `<!doctype html><html><head>${head}</head><body>${text}</body></html>`;
  if (/<head[\s>]/i.test(text)) return text.replace(/<head[^>]*>/i, (open) => `${open}${head}`);
  return text.replace(/<html[^>]*>/i, (open) => `${open}<head>${head}</head>`);
};

export const VisualFrame = { docOf, isKind };
