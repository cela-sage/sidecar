interface Box {
  h: number;
  w: number;
  x: number;
  y: number;
}

export interface MoveOptions {
  at?: number;
  ease?: Parameters<typeof Motion.ease>[0];
  frames: Keyframe[];
  ms?: number;
}

const boxOf = (el: Element): Box => {
  const { height, width, x, y } = el.getBoundingClientRect();
  return { h: height, w: width, x, y };
};

const middleOf = ({ h, w, x, y }: Box): [x: number, y: number] => [x + w / 2, y + h / 2];

/** Plays from the first frame given to the look the element has anyway, unless the last frame says otherwise. */
const move = (el: Element, options: MoveOptions): Animation => {
  const { at = 0, ease = "in-out", frames, ms = Motion.duration("travel") } = options;
  return el.animate(frames, { delay: at, duration: ms, easing: Motion.ease(ease), fill: "both" });
};

const come = (el: Element, at: number): Animation =>
  move(el, {
    at,
    ease: "out",
    frames: [{ offset: 0, opacity: 0, translate: "0 8px" }],
    ms: Motion.duration("arrive"),
  });

const leave = (el: Element): Animation =>
  move(el, { ease: "out", frames: [{ offset: 1, opacity: 0 }], ms: Motion.duration("base") });

export const Opening = { boxOf, come, leave, middleOf, move };
