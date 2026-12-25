import { hasClosest } from "./blocks.ts";
import { framesIn } from "./element.ts";
import { PageFind } from "./find.ts";
import { pressOf } from "./keys.ts";
import { FRAMED_CHANNEL, type FramedTold } from "./protocol.ts";
import { framing, say } from "./channel.ts";
import { installMemory } from "./memory.ts";
import { Pick } from "./pick.ts";
import { schemeOf } from "./scheme.ts";

type Told<K extends FramedTold["type"]> = Extract<FramedTold, { type: K }>;

const EDIT_STYLE =
  "del[data-sc-edit]{color:var(--danger);text-decoration:line-through}" +
  "ins[data-sc-edit]{background:color-mix(in oklch,var(--success) 16%,transparent);color:var(--success);text-decoration:none}";

let theme = new URLSearchParams(location.search).get("framed") ?? "";
let holdCode: string | undefined;
let over = "";
let hits: Range[] = [];
let at = 0;
let asked = "";
const bound = new WeakSet<Document>();

installMemory();

const style = document.createElement("style");
style.textContent = `.theme-toggle{display:none !important}${EDIT_STYLE}`;
document.head.append(style);

const stamp = (): void => {
  const root = document.documentElement;
  if (theme) root.setAttribute("data-theme", theme);
  if (!framing.fit) return;
  root.style.colorScheme = schemeOf(theme);
  root.setAttribute("data-fit", "");
};
stamp();

const hrefOf = (target: unknown): string | undefined => {
  return (hasClosest(target) && target.closest("a[href]")?.getAttribute("href")) || undefined;
};

const isLeaving = (href: string): boolean => /^(https?|file):/i.test(href) || !/^[a-z][a-z0-9+.-]*:/i.test(href);

const follow = (event: MouseEvent, doc: Document): void => {
  const href = hrefOf(event.target);
  if (!href) return;
  if (!href.startsWith("#")) {
    if (!isLeaving(href)) return;
    event.preventDefault();
    say({ type: "link", href });
    return;
  }
  if (!framing.fit) return;
  event.preventDefault();
  Pick.reveal(doc.getElementById(decodeURIComponent(href.slice(1))) ?? undefined);
};

const onClick = (event: MouseEvent, doc: Document): void => {
  if (event.defaultPrevented) return;
  if (Pick.isArmed()) return Pick.pickOn(event, doc);
  const run = hasClosest(event.target) ? event.target.closest("[data-run-cell]")?.getAttribute("data-run-cell") : "";
  if (run) {
    event.preventDefault();
    say({ type: "run", cell: run });
    return;
  }
  follow(event, doc);
};

const onKeyDown = (event: KeyboardEvent): void => {
  if (holdCode && event.code === holdCode) {
    event.preventDefault();
    return;
  }
  const press = pressOf(event, { armed: Pick.isArmed() });
  if (!press) return;
  if (press.key === "wide") Pick.widen(true);
  if (press.key === "hold") holdCode = event.code;
  if (press.take === "after") {
    setTimeout(() => event.defaultPrevented || say({ type: "key", key: press.key }));
    return;
  }
  if (press.take === "prevent") event.preventDefault();
  say({ type: "key", key: press.key });
};

// By the physical key, since ⌥ held over it turns the c of its release into a ç on a Mac.
const onKeyUp = (event: KeyboardEvent): void => {
  if (event.key === "Alt") {
    Pick.widen(false);
    say({ type: "key", key: "narrow" });
  }
  if (event.code !== (holdCode ?? "KeyC")) return;
  holdCode = undefined;
  say({ type: "key", key: "release" });
};

const onWheel = (event: WheelEvent): void => {
  if (framing.isGreeted) say({ type: "engage" });
  if (!(event.ctrlKey || event.metaKey)) return;
  event.preventDefault();
  say({ type: "wheel", delta: event.deltaY });
};

const onOver = (event: MouseEvent): void => {
  const href = hrefOf(event.target) ?? "";
  if (href === over) return;
  over = href;
  say({ type: "over", href: href || undefined });
};

const onLeave = (): void => {
  if (over) say({ type: "over" });
  over = "";
};

const bind = (doc: Document): void => {
  const win = doc.defaultView;
  if (!win || bound.has(doc)) return;
  bound.add(doc);
  doc.addEventListener("click", (event) => onClick(event, doc), true);
  doc.addEventListener("mouseover", onOver);
  doc.addEventListener("mouseleave", onLeave);
  doc.addEventListener("pointerdown", () => framing.isGreeted && say({ type: "engage" }), true);
  win.addEventListener("keydown", onKeyDown, true);
  win.addEventListener("keyup", onKeyUp, true);
  win.addEventListener("wheel", onWheel, { passive: false });
};

const attach = (): void => {
  for (const doc of framesIn(document)) bind(doc);
  Pick.attach();
};

const onScroll = (): void => {
  Pick.schedule();
  const el = document.scrollingElement;
  if (!framing.isGreeted || framing.fit || !el) return;
  const x = el.scrollWidth - el.clientWidth;
  const y = el.scrollHeight - el.clientHeight;
  say({ type: "scrolled", x: x > 0 ? el.scrollLeft / x : 0, y: y > 0 ? el.scrollTop / y : 0 });
};

const find = ({ forward, fresh, query }: Told<"find">): void => {
  const roots = framesIn(document);
  if (fresh || query !== asked) {
    hits = roots.flatMap((root) => PageFind.search(root, query));
    asked = query;
    at = 0;
  } else if (hits.length) at = (at + (forward ? 1 : -1) + hits.length) % hits.length;
  const active = hits[at];
  PageFind.paint({ active, ranges: hits, roots });
  say({ type: "found", active: active ? at + 1 : 0, matches: hits.length });
  Pick.reveal(active?.startContainer.parentElement ?? undefined);
};

const paintCell = ({ count, html, key, run }: Told<"cell">): void => {
  for (const doc of framesIn(document)) {
    const cell = doc.querySelector<HTMLElement>(`[data-cell="${CSS.escape(key)}"]`);
    if (!cell) continue;
    cell.dataset.state = run;
    const counter = cell.querySelector(".nb-count");
    if (counter && (run === "queued" || run === "running")) counter.textContent = "[*]";
    else if (counter && count) counter.textContent = `[${count}]`;
    const outputs = cell.querySelector(".nb-outputs");
    if (outputs && typeof html === "string") outputs.innerHTML = html;
  }
};

const scrollTo = ({ x, y }: Told<"scroll">): void => {
  const el = document.scrollingElement;
  if (!el) return;
  el.scrollLeft = x * (el.scrollWidth - el.clientWidth);
  el.scrollTop = y * (el.scrollHeight - el.clientHeight);
};

const zoomTo = ({ zoom }: Told<"zoom">): void => {
  const el = document.scrollingElement;
  const place = el && { x: el.scrollLeft / el.scrollWidth || 0, y: el.scrollTop / el.scrollHeight || 0 };
  document.documentElement.style.zoom = zoom === 1 ? "" : String(zoom);
  if (!el || !place) return;
  el.scrollLeft = place.x * el.scrollWidth;
  el.scrollTop = place.y * el.scrollHeight;
};

const greet = ({ fit }: Told<"hello">): void => {
  framing.isGreeted = true;
  framing.fit = fit;
  if (fit) style.textContent += "html{overflow:hidden !important}";
  stamp();
  if (document.readyState === "complete") attach();
};

const TOLD: { [K in FramedTold["type"]]: (told: Told<K>) => void } = {
  arm: ({ armed }) => Pick.arm(armed),
  cell: paintCell,
  find,
  "find-stop": ({ clear }) => {
    if (clear) hits = [];
    PageFind.paint({ ranges: [], roots: framesIn(document) });
  },
  held: ({ hit }) => Pick.hold(hit),
  hello: greet,
  inset: ({ px }) => {
    if (px) document.documentElement.style.setProperty("padding-inline-end", `${px}px`, "important");
    else document.documentElement.style.removeProperty("padding-inline-end");
  },
  scroll: scrollTo,
  theme: ({ theme: next }) => {
    theme = next;
    stamp();
  },
  wide: ({ wide }) => Pick.widen(wide),
  zoom: zoomTo,
};

const isTold = (data: unknown): data is FramedTold => {
  if (typeof data !== "object" || !data || !("channel" in data) || !("type" in data)) return false;
  return data.channel === FRAMED_CHANNEL && typeof data.type === "string" && data.type in TOLD;
};

const apply = <K extends FramedTold["type"]>(type: K, told: Told<K>): void => TOLD[type](told);

addEventListener("message", ({ data, source }: MessageEvent<unknown>) => {
  if (source === parent && isTold(data)) apply(data.type, data);
});

// A page's own theme script stamps too, so the app's has to come last.
addEventListener("load", () => {
  stamp();
  if (framing.isGreeted) attach();
});
addEventListener("scroll", onScroll, { passive: true });
addEventListener("resize", Pick.schedule);
bind(document);
say({ type: "ready" });
