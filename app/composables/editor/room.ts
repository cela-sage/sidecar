import { clamp } from "es-toolkit";

export type MenuSide = "above" | "below";

export interface MenuRoom {
  room: number;
  side: MenuSide;
}

export interface MenuRoomAsk {
  anchor: DOMRect;
  height: number;
  inside: Element;
}

const MARGIN = 8;
const TALLEST = 360;

const edgesOf = (from: Element): { bottom: number; top: number } => {
  const scroller = scrollerOf(from);
  const box = scroller?.getBoundingClientRect();
  const clear = scroller ? Number.parseFloat(getComputedStyle(scroller).paddingBottom) || 0 : 0;
  return {
    bottom: Math.min(box?.bottom ?? innerHeight, innerHeight) - clear - MARGIN,
    top: Math.max(box?.top ?? 0, 0) + MARGIN,
  };
};

export const useMenuRoom = ({ anchor, height, inside }: MenuRoomAsk): MenuRoom => {
  const { bottom, top } = edgesOf(inside);
  const below = bottom - anchor.bottom;
  const above = anchor.top - top;
  const side: MenuSide = below >= Math.min(height, TALLEST) || below >= above ? "below" : "above";
  return { room: clamp(side === "below" ? below : above, 0, TALLEST), side };
};
