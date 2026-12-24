import type { Directive } from "vue";

const px = (length: string): number => Number.parseFloat(length) || 0;

// A box whose text wraps stays as wide as it may be, so it takes the width of its longest line instead.
const hug = (box: HTMLElement): void => {
  box.style.width = "";
  const { paddingLeft, paddingRight, width } = getComputedStyle(box);
  const text = document.createRange();
  text.selectNodeContents(box);
  const drawn = box.getBoundingClientRect().width;
  if (!drawn) return;
  const line = (text.getBoundingClientRect().width * px(width)) / drawn;
  box.style.width = `${Math.ceil(line + px(paddingLeft) + px(paddingRight)) + 1}px`;
};

export const vHug: Directive<HTMLElement> = { mounted: hug, updated: hug };
