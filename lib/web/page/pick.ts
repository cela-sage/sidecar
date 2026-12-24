import {
  blockAt,
  framesIn,
  type Indexed,
  indexBlocks,
  indexedOf,
  locate,
  measure,
  originIn,
  pathOf,
  readAnchors,
  readPending,
  rectIn,
  selectionIn,
} from "./blocks.ts";
import { nameOf } from "./element.ts";
import type { WebHit, WebSelection } from "./protocol.ts";
import { framing, say } from "./channel.ts";

interface Pointer {
  clientX: number;
  clientY: number;
  doc: Document;
  target: unknown;
}

interface Held {
  path: string;
  text: string;
}

let indexed: Indexed[] = [];
let isAttached = false;
let armed = false;
let wide = false;
let hot: Element | undefined;
let picked: Element | undefined;
let held: Held | undefined;
let pointer: Pointer | undefined;
let selectedIn: Document | undefined;
let frame = 0;
const bound = new WeakSet<Document>();

const hitOf = (el: Element | undefined): WebHit | undefined => {
  const kept = el && indexedOf(indexed, el);
  if (!el || !kept) return undefined;
  const box = rectIn(el, document);
  return {
    height: box.height,
    key: kept.key,
    label: kept.label,
    left: box.left,
    name: nameOf(el),
    path: pathOf(el),
    text: kept.text,
    top: box.top,
    width: box.width,
  };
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
  say({ type: "select", selection });
};

const clearSelection = (): void => {
  selectedIn = undefined;
  say({ type: "select" });
};

// A body's own margins are outside its scroll height, so a page that ends in them would be cut at its last line.
// A body as tall as the frame is sized by it, and adding to that one would grow the frame without end.
const heightOf = (): number => {
  const { body, documentElement } = document;
  if (!body?.scrollHeight) return documentElement.scrollHeight;
  if (body.scrollHeight >= window.innerHeight) return body.scrollHeight;
  const above = body.getBoundingClientRect().top + window.scrollY;
  return Math.ceil(above + body.scrollHeight + (Number.parseFloat(getComputedStyle(body).marginBottom) || 0));
};

const layout = (): void => {
  frame = 0;
  say({
    type: "layout",
    anchors: readAnchors(document, 0),
    height: heightOf(),
    hot: hitOf(hot),
    marks: measure(indexed, { root: document }),
    pending: readPending(document, 0),
    picked: hitOf(picked),
  });
  if (selectedIn) postSelection(selectedIn);
};

const schedule = (): void => {
  if (!frame && isAttached) frame = requestAnimationFrame(layout);
};

// Another origin's frame swallows the pointer, so while armed it lets it through and is hit-tested by its box.
const opaqueIn = (doc: Document): HTMLIFrameElement[] => {
  return [...doc.querySelectorAll("iframe")].filter((one) => !one.contentDocument);
};

const shield = (on: boolean): void => {
  for (const doc of framesIn(document)) for (const one of opaqueIn(doc)) one.style.pointerEvents = on ? "none" : "";
};

const blockUnder = ({ clientX, clientY, doc, target }: Pointer, isWide: boolean): Element | undefined => {
  const embed = opaqueIn(doc).find((one) => {
    const box = one.getBoundingClientRect();
    return clientX >= box.left && clientX <= box.right && clientY >= box.top && clientY <= box.bottom;
  });
  return embed ?? blockAt(target, { hot, wide: isWide });
};

// ⌥ changes what the resting pointer means, and nothing else would light the new block until it moved.
const widen = (on: boolean): void => {
  if (wide === on) return;
  wide = on;
  if (!armed || !pointer) return;
  hot = blockUnder(pointer, wide);
  schedule();
};

const arm = (on: boolean): void => {
  armed = on;
  shield(on);
  hot = on && pointer ? blockUnder(pointer, wide) : undefined;
  if (!on) picked = undefined;
  schedule();
};

const hold = (hit: Held | undefined): void => {
  held = hit;
  picked = hit && locate({ indexed, doc: document, hit });
  if (!hit) hot = undefined;
  schedule();
};

// A drag that ended here selected words, and the chip asks about those rather than the block.
const pickOn = (event: MouseEvent, doc: Document): void => {
  if (doc.getSelection()?.isCollapsed === false) return;
  const node = blockUnder({ clientX: event.clientX, clientY: event.clientY, doc, target: event.target }, event.altKey);
  if (!node) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  picked = node;
  hot = node;
  const hit = hitOf(node);
  if (hit) say({ type: "pick", hit });
};

// A page sized to its content does not scroll, and one with no origin cannot scroll the reader's pane, so the reader does.
const reveal = (el: Element | undefined): void => {
  if (!el) return;
  if (!framing.fit) {
    el.scrollIntoView({ block: "center", inline: "nearest" });
    return;
  }
  const box = rectIn(el, document);
  say({ type: "reveal", top: box.top + box.height / 2 });
};

const onMove = (event: MouseEvent, doc: Document): void => {
  pointer = { clientX: event.clientX, clientY: event.clientY, doc, target: event.target };
  if (event.altKey !== wide) say({ type: "key", key: event.altKey ? "wide" : "narrow" });
  widen(event.altKey);
  if (!armed) return;
  const next = blockUnder(pointer, event.altKey);
  if (next === hot) return;
  hot = next;
  schedule();
};

const onLeave = (): void => {
  pointer = undefined;
  hot = undefined;
  schedule();
};

// The selection settles after the release, so it is read on the next frame.
const selectOnRelease = (doc: Document): void => {
  requestAnimationFrame(() => postSelection(doc));
};

const onSelection = (doc: Document): void => {
  if (selectedIn === doc && doc.getSelection()?.isCollapsed !== false) clearSelection();
};

const bind = (doc: Document): void => {
  if (bound.has(doc)) return;
  bound.add(doc);
  doc.addEventListener("mousemove", (event) => onMove(event, doc));
  doc.addEventListener("mouseleave", onLeave);
  doc.addEventListener("pointerdown", clearSelection, true);
  doc.addEventListener("pointerup", () => selectOnRelease(doc), true);
  doc.addEventListener("keyup", () => postSelection(doc), true);
  doc.addEventListener("selectionchange", () => onSelection(doc));
  new ResizeObserver(schedule).observe(doc.body ?? doc.documentElement);
  for (const one of doc.querySelectorAll("iframe")) one.addEventListener("load", attach);
};

// A nested page that navigates or loads late brings new blocks, so the whole tree is read again.
const attach = (): void => {
  const docs = framesIn(document);
  indexed = [];
  for (const doc of docs) indexBlocks(doc, indexed);
  picked = held && locate({ indexed, doc: document, hit: held });
  for (const doc of docs) bind(doc);
  shield(armed);
  isAttached = true;
  schedule();
};

export const Pick = {
  arm,
  attach,
  hold,
  isArmed: (): boolean => armed,
  pickOn,
  reveal,
  schedule,
  widen,
};
