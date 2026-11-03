import type { FramedSaid, FramedState } from "./protocol.ts";

{
  // FRAMED_CHANNEL's twin, since this classic script runs inline before the page's own and can't import it.
  const CHANNEL = "sidecar-framed";

  // A sandboxed document throws on storage, so a page that doesn't guard it would die at its first read.
  const memory = (): Storage => {
    const held = new Map<string, string>();
    return {
      get length(): number {
        return held.size;
      },
      clear: () => held.clear(),
      getItem: (key) => held.get(String(key)) ?? null, // external contract
      key: (at) => [...held.keys()][at] ?? null, // external contract
      removeItem: (key) => void held.delete(String(key)),
      setItem: (key, value) => void held.set(String(key), String(value)),
    };
  };
  for (const name of ["localStorage", "sessionStorage"])
    Object.defineProperty(window, name, { configurable: true, value: memory() });

  const say = (said: FramedSaid): void => parent.postMessage({ ...said, channel: CHANNEL }, "*");

  let theme = new URLSearchParams(location.search).get("framed") ?? "";
  const stamp = (): void => document.documentElement.setAttribute("data-theme", theme);
  stamp();
  // A page's own theme script stamps too, so the app's has to come last.
  addEventListener("load", stamp);

  const style = document.createElement("style");
  style.textContent = ".theme-toggle{display:none !important}";
  document.head.append(style);

  addEventListener("message", ({ data, source }: MessageEvent<Partial<FramedState>>) => {
    if (source !== parent || data?.channel !== CHANNEL) return;
    theme = data.theme ?? theme;
    stamp();
    document.documentElement.style.zoom = data.zoom === 1 ? "" : String(data.zoom);
  });

  // A pinch inside the frame would otherwise zoom the whole sidecar.
  addEventListener(
    "wheel",
    (event) => {
      if (!(event.ctrlKey || event.metaKey)) return;
      event.preventDefault();
      say({ wheel: event.deltaY });
    },
    { passive: false },
  );

  // A press inside the frame never reaches the app's own handler, so the preview learns of Esc from here.
  addEventListener("keydown", (event) => {
    if (event.key === "Escape") say({ escape: true });
  });

  // Followed in place, a link would navigate the page out of its own frame.
  addEventListener(
    "click",
    (event) => {
      const anchor = event.target instanceof Element ? event.target.closest("a[href]") : undefined;
      if (!(anchor instanceof HTMLAnchorElement) || anchor.getAttribute("href")?.startsWith("#")) return;
      if (!/^(https?|file):/.test(anchor.href)) return;
      event.preventDefault();
      say({ link: anchor.href });
    },
    true,
  );
}
