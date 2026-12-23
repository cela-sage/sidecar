import {
  actor,
  blend,
  circle,
  Ease,
  fromPath,
  mix,
  openStage,
  rippled,
  scaled,
  share,
  show,
  spring,
} from "@cela/design/film";
import type { Film, Ink, Knock, Point, Shape, Who } from "@cela/design/film";

export interface Mark {
  at: Point;
  corner: number;
  size: number;
}

export interface NameFilm {
  faces: { at: Point; size: number; who: Who }[];
  mark: Mark;
}

const LEAVE = 0.5;

/** The project's mark as a shape about its own middle. */
export const tileOf = ({ corner, size }: Mark): Shape => {
  const flat = size - corner * 2;
  const path = `M${corner} 0h${flat}a${corner} ${corner} 0 0 1 ${corner} ${corner}v${flat}a${corner} ${corner} 0 0 1 ${-corner} ${corner}h${-flat}a${corner} ${corner} 0 0 1 ${-corner} ${-corner}v${-flat}a${corner} ${corner} 0 0 1 ${corner} ${-corner}z`;
  return fromPath(path, { cx: size / 2, cy: size / 2, unit: 1 });
};

/** Everyone the project has so far closes their eyes, turns back into ink and runs together into its mark. */
export const name = (root: HTMLElement, { faces, mark }: NameFilm): Film => {
  const stage = openStage(root);
  const [mx, my] = mark.at;
  const people = faces.map(({ at, size, who }, index) => {
    const start = 0.12 + 0.05 * index;
    return { actor: actor(stage.cast, who), at, land: start + 0.16 + LEAVE, rise: index % 2 ? 1 : 0.3, size, start };
  });
  const last = Math.max(0, ...people.map(({ land }) => land));
  const knocks: Knock[] = people.map(({ at: [x, y], land }) => ({
    angle: Math.atan2(y - my, x - mx),
    at: land,
    force: 0.16,
  }));
  const tile = tileOf(mark);
  const length = last + 0.75;

  const render = (now: number): void => {
    show(stage.svg, now < length ? 1 - share(now, length - 0.22, 0.22) : 0);
    if (now >= length) return;
    const inks: Ink[] = [];
    let mass = 0;
    for (const {
      actor: one,
      at: [x, y],
      land,
      rise,
      size,
      start,
    } of people) {
      const melt = Ease.inOut(share(now, start, 0.2));
      const go = share(now, land - LEAVE, LEAVE);
      one.act({
        color: 1 - melt,
        form: 1 - melt,
        open: 1 - share(now, start - 0.1, 0.1),
        opacity: go > 0 ? 0 : 1,
        size: size * mix(1, 0.86, melt),
        x,
        y,
      });
      mass += Ease.out(share(now, land - 0.06, 0.2)) / people.length;
      if (go <= 0 || go >= 1) continue;
      const spot = (along: number): Point => {
        const eased = Ease.inOut(along);
        return [mix(x, mx, eased), mix(y, my, eased ** 1.5) - 46 * Math.sin(eased * Math.PI) * rise];
      };
      const [px, py] = spot(go);
      const [ax, ay] = spot(Math.max(0, go - 0.03));
      inks.push({
        angle: Math.atan2(py - ay, px - ax),
        goo: 40,
        shape: circle(size * 0.4),
        stretch: 1 + Math.min(0.5, Math.hypot(px - ax, py - ay) / 60),
        x: px,
        y: py,
      });
    }
    if (mass > 0) {
      const settled = spring(now - last - 0.08, { damping: 0.6, hz: 2.4 });
      const round = circle(mark.size * 0.56 * Math.sqrt(mass));
      inks.push({ goo: 40, shape: rippled(blend(round, scaled(tile, 1), settled), knocks, now), x: mx, y: my });
    }
    stage.pool(inks);
  };
  return { length, render };
};
