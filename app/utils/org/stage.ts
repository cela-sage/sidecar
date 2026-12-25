import { sortBy } from "es-toolkit";
import type { CarryBlock } from "./carry.ts";

export interface StageAround {
  ahead: HTMLElement[];
  behind: HTMLElement[];
  home: string;
  siblings: HTMLElement[];
}

export interface StageScroll {
  by: number;
  ms: number;
}

const FACES = 4;
const FACE_PX = 18;
const FACE_ROOM_PX = 21;
const INSET_PX = 10;
const SEATS = ["DL", "SL", "AL", "IC"];
const VARS = ["--carry-by", "--carry-h", "--carry-top", "--carry-y", "--tuck-room", "--tuck-x"];

const px = (size: number): string => `${size}px`;

const childrenOf = (el: Element): HTMLElement[] => [...el.children].filter((one) => one instanceof HTMLElement);

const every = (root: HTMLElement, selector: string): HTMLElement[] => [...root.querySelectorAll<HTMLElement>(selector)];

const marginOf = (el: Element): number => Number.parseFloat(getComputedStyle(el).marginTop);

const rankOf = ({ dataset }: HTMLElement): number => SEATS.indexOf(dataset.role ?? "");

const behindOf = (el: HTMLElement, root: HTMLElement): HTMLElement[] => {
  const home = el.parentElement;
  if (!home || el === root) return [];
  const all = childrenOf(home);
  return [...all.slice(all.indexOf(el) + 1), ...behindOf(home, root)];
};

const around = (block: HTMLElement, root: HTMLElement): StageAround => {
  const inside = childrenOf(block.parentElement ?? root);
  const siblings = inside.filter(({ dataset }) => dataset.list === block.dataset.list);
  return {
    ahead: inside.slice(0, inside.indexOf(siblings.at(0) ?? block)),
    behind: behindOf(siblings.at(-1) ?? block, root),
    home: block.parentElement?.closest<HTMLElement>("[data-id]")?.dataset.id ?? "",
    siblings,
  };
};

const move = (el: HTMLElement, y: number): void => {
  el.dataset.moves = "true";
  el.style.setProperty("--carry-y", px(y));
};

const follow = (el: HTMLElement, y: number): void => el.style.setProperty("--carry-by", px(y));

/** Puts a plate under what is held, clear of the space a domain keeps above its name. */
const hold = (el: HTMLElement, height: number): void => {
  const above = el.dataset.list === "domains" && el.firstElementChild ? marginOf(el.firstElementChild) : 0;
  el.dataset.held = "true";
  el.style.setProperty("--carry-top", px(above));
  el.style.setProperty("--carry-h", px(height - above));
  follow(el, 0);
};

const blockOf = (el: HTMLElement, isClosing: boolean): CarryBlock => {
  const { bottom, height, top } = el.getBoundingClientRect();
  const closed = isClosing ? (el.firstElementChild?.getBoundingClientRect().bottom ?? bottom) - top : height;
  return { closed, height, top };
};

/** Tucks everyone in a block into its first row, their faces side by side at its end. */
const close = (block: HTMLElement): void => {
  const [head] = childrenOf(block);
  if (!head) return;
  const { height, right, top } = head.getBoundingClientRect();
  const rows = every(block, '[role="treeitem"]').filter((row) => row !== head);
  const seated = rows.filter((row) => rankOf(row) >= 0);
  const faced = sortBy(seated, [rankOf]).slice(0, FACES);
  for (const row of rows) {
    const box = row.getBoundingClientRect();
    row.dataset.tucked = faced.includes(row) ? "face" : "gone";
    move(row, top + (height - box.height) / 2 - box.top);
  }
  for (const [at, row] of faced.toReversed().entries()) {
    const left = row.querySelector("[data-face]")?.getBoundingClientRect().left ?? 0;
    row.style.setProperty("--tuck-x", px(right - INSET_PX - at * FACE_ROOM_PX - FACE_PX - left));
  }
  head.dataset.closed = "true";
  head.style.setProperty("--tuck-room", px(INSET_PX + faced.length * FACE_ROOM_PX));
};

/** Sends everything back to where it stands on its own, and opens what was closed. */
const open = (root: HTMLElement): void => {
  for (const el of every(root, "[data-tucked]")) delete el.dataset.tucked;
  for (const el of every(root, "[data-closed]")) delete el.dataset.closed;
  for (const el of every(root, '[data-moves="true"]')) move(el, 0);
};

const clear = (root: HTMLElement): void => {
  for (const el of every(root, "[style], [data-beside]")) {
    for (const name of VARS) el.style.removeProperty(name);
    delete el.dataset.beside;
    delete el.dataset.held;
    delete el.dataset.moves;
  }
};

/** Scrolls at once and lets everything slide after it, so it moves as one with the rows. */
const scroll = (root: HTMLElement, { by, ms }: StageScroll): void => {
  const before = root.scrollTop;
  root.scrollTop += by;
  const slid = px(root.scrollTop - before);
  for (const one of childrenOf(root))
    one.animate([{ translate: `0 ${slid}` }, { translate: "none" }], { duration: ms, easing: Motion.ease("out") });
};

/** The sidebar's rows while one of them is carried. */
export const OrgStage = { around, blockOf, clear, close, follow, hold, move, open, scroll };
