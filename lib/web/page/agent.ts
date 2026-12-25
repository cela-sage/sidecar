import { isObject } from "../../text.ts";
import { hasClosest } from "./blocks.ts";
import { elementAt, findIn, framesIn, nameOf, pathOf, readElement, rectIn } from "./element.ts";
import { pressOf } from "./keys.ts";
import { type Indexed, indexBlocks, indexedOf, measure, readAnchors } from "./marks.ts";
import {
  type AgentMessage,
  CHANNEL,
  type Envelope,
  isEnvelope,
  type OutlineAsk,
  type SidecarMessage,
  type WebHit,
  type WebOutline,
} from "./protocol.ts";
import { selectionOf } from "./selection.ts";
import { Travel } from "./travel.ts";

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
let isSignIn = false;
let stale = true;
let frame = 0;
let shown = "";
const bound = new WeakSet<Document>();

// The page talks to its own window, where the webview preload is listening to carry it to Sidecar.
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

const postSelection = (doc: Document): void => {
  const selection = selectionOf(doc, hitOf);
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
    isSignIn = Travel.wantsSignIn();
    stale = false;
  }
  const icon = document.querySelector<HTMLLinkElement>("link[rel~='icon']")?.href || `${location.origin}/favicon.ico`;
  const page = `${location.href}\n${document.title}\n${icon}\n${isSignIn}`;
  if (page !== shown) {
    shown = page;
    const { href: url } = location;
    post({ type: "page", how: Travel.arrival(), page: { icon, isSignIn, title: document.title, url } });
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

// ⌥ changes what the resting pointer means, and nothing else would light the new block until it moved.
const widen = (on: boolean): void => {
  if (wide === on) return;
  wide = on;
  if (!armed || !resting) return;
  hot = elementAt(resting, wide);
  schedule();
};

const onKeyDown = (event: KeyboardEvent): void => {
  const press = pressOf(event, { armed });
  if (!press) return;
  if (press.key === "wide") widen(true);
  if (press.key === "hold") holdCode = event.code;
  if (press.take === "after") {
    setTimeout(() => event.defaultPrevented || post({ type: "key", key: press.key }));
    return;
  }
  if (press.take === "prevent") event.preventDefault();
  post({ type: "key", key: press.key });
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
      if (doc === document) Travel.leave(event);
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
Travel.watch({ busy: (busy) => post({ type: "busy", busy }), moved: schedule });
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
    Travel.step(message.by, message.to);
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

// Said once the document is parsed, so Sidecar shows the page without waiting on every subresource and nested frame.
post({ type: "ready" });
