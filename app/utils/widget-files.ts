export interface WidgetFilesAt {
  key: string;
  pass: string;
  cwd?: string;
}

const rootOf = ({ key, pass }: WidgetFilesAt): string =>
  new URL(`/shown/${encodeURIComponent(key)}/${pass}/`, location.origin).href;

const scriptOf = ({ cwd = "", ...at }: WidgetFilesAt): string => `(() => {
  const ROOT = ${JSON.stringify(rootOf(at))};
  const HOME = ${JSON.stringify(FileRefs.absolute({ path: "~/", cwd }) ?? "/")};
  const BASE = "file://" + ${JSON.stringify(`${cwd}/`)};
  const SHOWN = "img,audio,video,source,image";
  const NAMED = ["src", "poster", "href"];
  const addressOf = (said) => {
    const raw = String(said).trim();
    if (!raw || /^(?!file:)[a-z][a-z0-9+.-]*:|^#|^[/]{2}/i.test(raw)) return undefined;
    return ROOT + new URL(raw.replace(/^~[/]/, HOME), BASE).pathname.slice(1);
  };
  const point = (part) => {
    for (const name of NAMED) {
      const raw = part.getAttribute(name);
      const address = raw && addressOf(raw);
      if (!address) continue;
      part.setAttribute(name, address);
      if (part.matches("source")) part.parentElement?.load?.();
    }
  };
  new MutationObserver((records) => {
    for (const { addedNodes, target } of records)
      for (const node of [target, ...addedNodes]) {
        if (!(node instanceof Element)) continue;
        for (const part of [node, ...node.querySelectorAll(SHOWN)]) if (part.matches(SHOWN)) point(part);
      }
  }).observe(document, { attributeFilter: NAMED, childList: true, subtree: true });
  for (const { prototype } of [HTMLImageElement, HTMLMediaElement]) {
    const src = Object.getOwnPropertyDescriptor(prototype, "src");
    Object.defineProperty(prototype, "src", {
      ...src,
      set(raw) {
        src.set.call(this, addressOf(raw) ?? raw);
      },
    });
  }
  const Sound = Audio;
  window.Audio = function (raw) {
    const sound = new Sound();
    if (raw !== undefined) sound.src = raw;
    return sound;
  };
})();`;

export const WidgetFiles = { rootOf, scriptOf };
