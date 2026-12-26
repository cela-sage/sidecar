export interface LayoutBox {
  height: number;
  width: number;
  x: number;
  y: number;
}

export const layoutBoxOf = (el: HTMLElement): LayoutBox => {
  const box = { height: el.offsetHeight, width: el.offsetWidth, x: 0, y: 0 };
  let at: Element | undefined = el;
  while (at instanceof HTMLElement) {
    box.x += at.offsetLeft;
    box.y += at.offsetTop;
    at = at.offsetParent ?? undefined;
  }
  return box;
};
