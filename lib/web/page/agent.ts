import {
  framesIn,
  hasClosest,
  type Indexed,
  indexBlocks,
  indexedOf,
  isTyping,
  measure,
  originIn,
  pathOf,
  readAnchors,
  rectIn,
  selectionIn,
} from "./blocks.ts";
import { elementAt, findIn, nameOf, readElement } from "./element.ts";
import type { WebArrival } from "../../../shared/types/web.ts";
import { isObject } from "../../text.ts";
import { findOf, isAddressKey, isSearchKey, kOf, stepOf } from "./keys.ts";
import {
  type AgentMessage,
  CHANNEL,
  type Envelope,
  isEnvelope,
  type OutlineAsk,
  type SidecarMessage,
  type WebHit,
  type WebKey,
  type WebOutline,
  type WebSelection,
} from "./protocol.ts";

const nav = "navigation" in window ? window.navigation : undefined;

let how: WebArrival = nav?.activation?.navigationType ?? "push";
let isGreeted = false;
let armed = false;
let wide = false;
let resting: EventTarget | undefined;
let holdCode: string | undefined;
let indexed: Indexed[] = [];
let hot: Element | undefined;
let linked = "";
let outlined: (OutlineAsk & { el?: Element })[] = [];
let selectedIn: Document | undefined;
let stale = true;
let frame = 0;
let shown = "";
const bound = new WeakSet<Document>();

// The page talks to its own window, where the webview preload is listening to carry it to the sidecar.
const post = (message: AgentMessage): void => {
  const envelope = { ...message, channel: CHANNEL } satisfies Envelope<AgentMessage>;
  window.postMessage({ data: envelope, sidecar: "up" }, "*");
};

const hitOf = (el: Element | undefined): WebHit | undefined => {
  if (!el) return undefined;
  const held = indexedOf(indexed, el);
  const box = rectIn(el, document);
  const name = nameOf(el);
  return {
    height: box.height,
    key: held?.key ?? "",
    label: held?.label ?? name,
    left: box.left,
    name,
    path: pathOf(el),
    text: held?.text ?? "",
    top: box.top,
    width: box.width,
  };
};

// A re-render swaps a picked node for a new one, which its selector finds again.
const outlinesOf = (): WebOutline[] => {
  const out: WebOutline[] = [];
  const docs = framesIn(document);
  for (const one of outlined) {
    if (!one.el?.isConnected) one.el = findIn(docs, one.selector);
    if (!one.el) continue;
    const box = rectIn(one.el, document);
    out.push({ height: box.height, id: one.id, left: box.left, name: nameOf(one.el), top: box.top, width: box.width });
  }
  return out;
};

const selectionOf = (doc: Document): WebSelection | undefined => {
  const selection = selectionIn(doc);
  const hit = selection?.block && hitOf(selection.block);
  if (!selection || !hit) return undefined;
  const { x, y } = originIn(doc, document);
  const { bottom, left, right, top } = selection.end;
  return { end: { bottom: bottom + y, left: left + x, right: right + x, top: top + y }, hit, quote: selection.quote };
};

const postSelection = (doc: Document): void => {
  const selection = selectionOf(doc);
  if (!selection && selectedIn !== doc) return;
  selectedIn = selection ? doc : undefined;
  post({ type: "select", selection });
};

const clearSelection = (): void => {
  if (!selectedIn) return;
  selectedIn = undefined;
  post({ type: "select" });
};

const layout = (): void => {
  frame = 0;
  if (stale) {
    const docs = framesIn(document);
    const fresh: Indexed[] = [];
    for (const doc of docs) indexBlocks(doc, fresh);
    indexed = fresh;
    for (const doc of docs) bind(doc);
    stale = false;
  }
  const icon = document.querySelector<HTMLLinkElement>("link[rel~='icon']")?.href || `${location.origin}/favicon.ico`;
  const page = `${location.href}\n${document.title}\n${icon}`;
  if (page !== shown) {
    shown = page;
    post({ type: "page", how, page: { icon, title: document.title, url: location.href } });
  }
  post({
    type: "layout",
    anchors: readAnchors(document, 0),
    hot: hitOf(hot),
    marks: measure(indexed, { root: document }),
    outlines: outlinesOf(),
  });
  if (selectedIn) postSelection(selectedIn);
};

const schedule = (reindex = false): void => {
  stale ||= reindex;
  if (!frame && isGreeted) frame = requestAnimationFrame(layout);
};

// A new tab or the window above would take the page out of the sidecar, so those links open in place.
const leave = (event: MouseEvent): void => {
  const link = hasClosest(event.target) ? event.target.closest("a[href]") : undefined;
  if (!(link instanceof HTMLAnchorElement) || event.defaultPrevented || event.metaKey || event.ctrlKey) return;
  const target = link.target || document.querySelector<HTMLBaseElement>("base[target]")?.target || "";
  if (!/^_(blank|parent|top)$/i.test(target) || !/^https?:$/.test(new URL(link.href, location.href).protocol)) return;
  event.preventDefault();
  location.assign(link.href);
};

// The frame's own entry when it is the page asked for, which keeps an app's state; a frame that forgot it loads it in place.
const step = (by: -1 | 1, to: string): void => {
  const index = nav?.currentEntry?.index ?? -1;
  const next = index < 0 ? undefined : nav?.entries()[index + by];
  if (!nav || next?.url !== to) {
    location.replace(to);
    return;
  }
  const { committed, finished } = nav.traverseTo(next.key);
  committed?.catch(() => undefined);
  finished?.catch(() => undefined);
};

// ⌥ changes what the resting pointer means, and nothing else would light the new block until it moved.
const widen = (on: boolean): void => {
  if (wide === on) return;
  wide = on;
  if (!armed || !resting) return;
  hot = elementAt(resting, wide);
  schedule();
};

// Read once the site has had the press, so a site's own search, as Docs has, keeps ⌘F and its own dialog keeps Escape.
const postUnlessTaken = (event: KeyboardEvent, key: WebKey): void => {
  setTimeout(() => event.defaultPrevented || post({ type: "key", key }));
};

const onKeyDown = (event: KeyboardEvent): void => {
  const meta = event.metaKey || event.ctrlKey;
  const by = isTyping(event.target) ? undefined : stepOf(event);
  const find = findOf(event);
  if (event.key === "Alt") {
    widen(true);
    post({ type: "key", key: "wide" });
  } else if (by) {
    event.preventDefault();
    post({ type: "key", key: by < 0 ? "back" : "forward" });
  } else if (isAddressKey(event)) {
    event.preventDefault();
    post({ type: "key", key: "address" });
  } else if (isSearchKey(event)) {
    event.preventDefault();
    post({ type: "key", key: "search" });
  } else if (find) {
    postUnlessTaken(event, find);
  } else if (kOf(event) === "comment") {
    event.preventDefault();
    post({ type: "key", key: "comment" });
  } else if (kOf(event) === "prompt") {
    event.preventDefault();
    post({ type: "key", key: "prompt" });
  } else if (meta && event.key.toLowerCase() === "r") {
    event.preventDefault();
    post({ type: "key", key: "reload" });
  } else if (meta && !isTyping(event.target) && event.key === "Backspace") {
    post({ type: "key", key: "remove" });
  } else if (meta && !event.shiftKey && !isTyping(event.target) && event.key.toLowerCase() === "z") {
    post({ type: "key", key: "undo" });
  } else if (event.key === "Escape" && armed) {
    event.preventDefault();
    post({ type: "key", key: "escape" });
  } else if (event.key === "Escape") {
    postUnlessTaken(event, "escape");
  } else if (!meta && !event.altKey && !isTyping(event.target) && event.key.toLowerCase() === "c" && !event.repeat) {
    holdCode = event.code;
    post({ type: "key", key: "hold" });
  } else if (!meta && !event.altKey && !isTyping(event.target) && event.key.toLowerCase() === "f" && !event.repeat) {
    post({ type: "key", key: "full" });
  }
};

// The selection settles after the release, so it is read on the next frame.
const selectOnRelease = (doc: Document): void => {
  requestAnimationFrame(() => postSelection(doc));
};

// By the physical key, since ⌥ held over it turns the c of its release into a ç on a Mac.
const releaseHold = (event: KeyboardEvent): void => {
  if (event.code !== (holdCode ?? "KeyC")) return;
  holdCode = undefined;
  post({ type: "key", key: "release" });
};

const bind = (doc: Document): void => {
  const win = doc.defaultView;
  if (!win || bound.has(doc)) return;
  bound.add(doc);

  // Armed, the site must not see a press on a block, but its default still runs so a drag selects words.
  const press = (event: Event): void => {
    if (event.type === "pointerdown") clearSelection();
    if (armed && elementAt(event.target)) event.stopImmediatePropagation();
  };
  const click = (event: MouseEvent): void => {
    if (!armed) {
      if (doc === document) leave(event);
      return;
    }
    const node = elementAt(event.target, event.altKey);
    if (!node) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (doc.getSelection()?.isCollapsed === false) return;
    const hit = hitOf(node);
    if (!hit) return;
    hot = node;
    post({ type: "pick", element: readElement(node, document), hit });
  };

  for (const type of ["pointerdown", "mousedown"]) win.addEventListener(type, press, true);
  win.addEventListener("click", click, true);
  win.addEventListener(
    "mousemove",
    (event) => {
      resting = event.target ?? undefined;
      if (event.altKey !== wide) post({ type: "key", key: event.altKey ? "wide" : "narrow" });
      widen(event.altKey);
      if (!armed) return;
      const next = elementAt(event.target, event.altKey);
      if (next === hot) return;
      hot = next;
      schedule();
    },
    true,
  );
  doc.addEventListener("mouseleave", () => {
    resting = undefined;
    hot = undefined;
    schedule();
  });
  doc.addEventListener("mouseover", (event) => {
    const href = hasClosest(event.target) ? event.target.closest("a[href]")?.getAttribute("href") : undefined;
    const url = href && URL.canParse(href, doc.baseURI) ? new URL(href, doc.baseURI).href : "";
    if (url === linked) return;
    linked = url;
    post({ type: "link", url: url || undefined });
  });
  win.addEventListener("pointerup", () => selectOnRelease(doc), true);
  doc.addEventListener("selectionchange", () => {
    if (selectedIn === doc && doc.getSelection()?.isCollapsed !== false) clearSelection();
  });
  win.addEventListener("keydown", onKeyDown, true);
  win.addEventListener(
    "keyup",
    (event) => {
      postSelection(doc);
      if (event.key === "Alt") {
        widen(false);
        post({ type: "key", key: "narrow" });
      }
      releaseHold(event);
    },
    true,
  );
  win.addEventListener("scroll", () => schedule(), true);
};

bind(document);
window.addEventListener("resize", () => schedule());
window.addEventListener("popstate", () => schedule(true));
window.addEventListener("hashchange", () => schedule(true));
nav?.addEventListener("currententrychange", (event) => {
  how = event.navigationType ?? "push";
  schedule();
});
nav?.addEventListener("navigate", (event) => {
  if (!event.defaultPrevented && !event.destination.sameDocument && !event.hashChange)
    post({ type: "busy", busy: true });
});
// A page that intercepts its own navigations never loads a new document, so it says when it is done instead.
for (const type of ["navigatesuccess", "navigateerror"])
  nav?.addEventListener(type, () => post({ type: "busy", busy: false }));
for (const name of ["pushState", "replaceState"] as const) {
  const native = history[name];
  history[name] = function (this: History, ...args: Parameters<History["pushState"]>): void {
    native.apply(this, args);
    schedule(true);
  };
}
new MutationObserver(() => schedule(true)).observe(document.documentElement, {
  characterData: true,
  childList: true,
  subtree: true,
});

const greeted = (): void => {
  isGreeted = true;
  shown = "";
  schedule(true);
};

const applySidecar = (message: Envelope<SidecarMessage>): void => {
  if (message.type === "arm") {
    armed = message.armed;
    hot = armed && resting ? elementAt(resting, wide) : undefined;
    schedule();
  } else if (message.type === "wide") {
    widen(message.wide);
  } else if (message.type === "outline") {
    const held = new Map(outlined.map((one) => [one.id, one.el]));
    outlined = message.picks.map((one) => ({ ...one, el: held.get(one.id) }));
    schedule();
  } else if (message.type === "step") {
    step(message.by, message.to);
  } else if (message.type === "theme") {
    document.documentElement.setAttribute("data-theme", message.theme);
  }
};

window.addEventListener("message", (event: MessageEvent) => {
  const relay = isObject(event.data) ? event.data : undefined;
  if (relay?.sidecar !== "down") return;
  const message = relay.data;
  if (!isEnvelope<SidecarMessage>(message)) return;
  if (message.type === "hello") greeted();
  else applySidecar(message);
});

// Said once the document is parsed, so the sidecar shows the page without waiting on every subresource and nested frame.
post({ type: "ready" });
