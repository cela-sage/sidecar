export interface Size {
  height: number;
  width: number;
}

export interface Point {
  x: number;
  y: number;
}

const INSET = { bottom: 28, side: 48, top: 60 } as const;
const CARD_PAD = 24;

const padOf = (isSvg: boolean): number => (isSvg ? CARD_PAD : 0);

const centreOf = (window: Size): Point => ({
  x: window.width / 2,
  y: INSET.top + (window.height - INSET.top - INSET.bottom) / 2,
});

// A raster is never drawn bigger than it is, where a vector has no size to blur.
const fitOf = ({ isSvg, natural, window }: { isSvg: boolean; natural: Size; window: Size }): number => {
  if (!natural.width || !natural.height) return 1;
  const pad = padOf(isSvg) * 2;
  const room = { height: window.height - INSET.top - INSET.bottom - pad, width: window.width - INSET.side * 2 - pad };
  const scale = Math.min(room.width / natural.width, room.height / natural.height);
  return isSvg ? scale : Math.min(scale, 1);
};

export interface PictureViewBetweenOptions {
  value: number;
  low: number;
  high: number;
}

const between = ({ value, low, high }: PictureViewBetweenOptions): number => Math.min(Math.max(value, low), high);

const clamp = ({ pan, shown, window }: { pan: Point; shown: Size; window: Size }): Point => {
  const slack = (shown.width - window.width) / 2;
  const middle = centreOf(window).y;
  const low = window.height - middle - shown.height / 2;
  const high = shown.height / 2 - middle;
  return {
    x: slack > 0 ? between({ value: pan.x, low: -slack, high: slack }) : 0,
    y: low <= high ? between({ value: pan.y, low, high }) : 0,
  };
};

const zoomAbout = ({ at, pan, ratio }: { at: Point; pan: Point; ratio: number }): Point => ({
  x: at.x - (at.x - pan.x) * ratio,
  y: at.y - (at.y - pan.y) * ratio,
});

export const PictureView = { centreOf, clamp, fitOf, padOf, zoomAbout };
