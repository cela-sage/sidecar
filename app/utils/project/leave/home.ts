import {
  circle,
  clamp,
  draw,
  Ease,
  folder,
  folderShape,
  leap,
  mix,
  place,
  readLine,
  ring,
  rippled,
  scaled,
  setGlyph,
  share,
  show,
  spring,
} from "@cela/design/film";
import type { Folder, Ink, Point, Stage } from "@cela/design/film";
import { toss } from "../film/toss";

export interface GoingHome {
  /** The ink of a moment, `now` counted from when Chief of Staff melts and `closing` from the user's press. */
  render: (now: number, closing: number) => Ink[];
}

export interface GoingHomeOptions {
  /** Where Chief of Staff melts, and how large its drop is. */
  chief: { at: Point; radius: number };
  folders: string[];
  /** Holds the last screen, whose parts are marked `title`, `lead` and `go`. */
  scene: HTMLElement;
  /** Where the full stop goes as the next project opens. */
  seatOf: () => { at: Point; size: number } | undefined;
}

interface Moment {
  closing: number;
  now: number;
}

interface Shelved {
  drawn: Folder;
  home: Point;
  start: number;
  tilt: number;
}

/** In seconds from when Chief of Staff melts. */
const T = { go: 2.3, lead: 2, leap: 0.22, out: 0.7, stop: 1.6, title: 1.24 };
const POOL = 92;
const TILTS = [-7, 5, -3, 6, -5, 4, -6];
const FALL = 0.36;
const HOME = 0.6;

/** Chief of Staff's ink lets the folders out, falls into the full stop of what the screen says, and goes on to the next project. */
export const goingHome = (stage: Stage, { chief, folders, scene, seatOf }: GoingHomeOptions): GoingHome => {
  const middle = stage.width / 2;
  const part = (name: string): HTMLElement | undefined =>
    scene.querySelector<HTMLElement>(`[data-film="${name}"]`) ?? undefined;
  const [title, lead, go] = [part("title"), part("lead"), part("go")];
  const spots = title ? readLine(title, stage) : [];
  const { size, y: base } = spots[0] ?? { size: 96, y: stage.height * 0.7 };
  const pool: Point = [middle, base - 118];
  const shelf = base - Math.min(352, base - 130);

  const clip = draw(stage.defs, "clipPath", { id: `${stage.uid}-title` });
  draw(clip, "rect", { height: size * 1.06, width: stage.width, y: base - size * 0.82 });
  const line = draw(stage.front, "g", { "clip-path": `url(#${stage.uid}-title)` });
  const end = spots.at(-1);
  const letters = spots.slice(0, -1).map(({ cx, glyph }) => ({ cx, node: setGlyph(line, glyph, { size }) }));
  const stop: Point = [end?.cx ?? middle, base - size * 0.055];
  const dot = size * 0.064;

  const reach = Math.min(204, (stage.width - 300) / Math.max(1, folders.length - 1));
  const scale = 11.6 * Math.min(1, reach / 176);
  const shape = folderShape();
  const middling = (folders.length - 1) / 2;
  const row: Shelved[] = folders.map((name, at) => ({
    drawn: folder(stage.front, name, `${stage.uid}-home${at}`),
    home: [middle + (at - middling) * reach, shelf + (folders.length > 1 ? 22 * (-1) ** (at + 1) : 0)],
    start: T.out + 0.085 * Math.abs(at - middling),
    tilt: TILTS[at % TILTS.length] ?? 0,
  }));
  const pushes = row.map(({ home: [x, y], start }) => ({
    angle: Math.atan2(y - pool[1], x - pool[0]),
    at: start,
    force: -0.2,
  }));
  const jump = leap({
    from: chief.at,
    radius: (now) => mix(chief.radius, POOL, Ease.out(share(now, T.leap, 0.4))),
    start: T.leap,
    to: pool,
  });

  const radiusAt = (now: number): number => {
    let left = 1;
    for (const { start } of row) left -= (0.92 / row.length) * Ease.out(share(now, start, 0.2));
    return POOL * Math.sqrt(Math.max(0.05, left));
  };

  const drawFolder = ({ drawn, home: [hx, hy], start, tilt }: Shelved, { closing, now }: Moment): Ink[] => {
    const leaves = Ease.in(share(closing, 0, 0.3));
    show(drawn.node, now >= start ? 1 - leaves : 0);
    if (now < start || leaves >= 1) return [];
    const out = share(now, start, 0.46);
    const left = 1 - Ease.out(out);
    const sway = Math.sin((now + start * 9) * 1.6) * 3 * (1 - left);
    const bounce = 10 * ring(now - start - 0.3, { decay: 5, hz: 2 });
    const x = mix(hx, pool[0], left ** 1.3);
    const y = mix(hy, pool[1], left ** 1.6) + sway - bounce - 26 * leaves;
    const angle = mix(tilt, 0, left);
    const grown = scale * mix(1, 0.3, left);
    const long = Math.sqrt(1 + 0.45 * Math.sin(out * Math.PI) * left);
    drawn.put({ angle, scale: grown / long, scaleY: grown * long, x, y });
    drawn.fill(1 - Ease.inOut(share(now, start + 0.42, 0.7)), now);
    drawn.label(share(now, start + 0.4, 0.3));
    if (left < 0.25) return [];
    const turn = (angle * Math.PI) / 180;
    return [{ angle: Math.PI / 2, goo: 64, shape: scaled(shape, grown * 0.97), stretch: long, turn, x, y }];
  };

  const drawPool = (now: number, closing: number): Ink[] => {
    const fallen = share(now, T.stop, FALL);
    if (closing > 0.06) return [];
    if (fallen >= 1) {
      const settling = 1 + 0.5 * ring(now - T.stop - FALL, { decay: 7, hz: 3 });
      return [{ goo: 1, shape: circle(dot * settling), x: stop[0], y: stop[1] }];
    }
    let push = 0;
    for (const { at } of pushes) push += 16 * ring(now - at, { decay: 7, hz: 2.4 });
    const radius = mix(radiusAt(now), dot, Ease.inOut(fallen));
    return [
      {
        angle: Math.PI / 2,
        goo: 64 * (1 - fallen),
        shape: rippled(circle(radius), pushes, now),
        stretch: 1 + 0.5 * fallen * (1 - fallen),
        x: mix(pool[0], stop[0], Ease.inOut(fallen)),
        y: mix(pool[1] + push - 40 * Math.sin(fallen * Math.PI), stop[1], fallen ** 1.8),
      },
    ];
  };

  const reveal = (node: HTMLElement | undefined, opacity: number): void => {
    if (!node) return;
    node.style.opacity = String(opacity);
    node.style.visibility = opacity > 0 ? "visible" : "hidden";
  };

  const drawWords = (now: number, closing: number): void => {
    const left = 1 - Ease.in(share(closing, 0, 0.28));
    for (const [at, { cx, node }] of letters.entries()) {
      const rise = spring(now - T.title - 0.028 * at, { damping: 0.82, hz: 1.9 });
      show(node, now > T.title ? left : 0);
      place(node, { x: cx, y: base + size * (1 - rise) });
    }
    reveal(lead, clamp(Ease.out(share(now, T.lead, 0.45))) * left);
    reveal(go, clamp(Ease.out(share(now, T.go, 0.3))) * left);
  };

  const drawNext = (closing: number): Ink[] => {
    const seat = seatOf();
    if (closing < 0.06) return [];
    const dries = 1 - share(closing, 0.06, 0.24);
    if (!seat) return dries > 0 ? [{ goo: 1, shape: circle(dot * dries), x: stop[0], y: stop[1] }] : [];
    return toss(
      { from: stop, goo: 1, height: 70, radius: [dot, (seat.size / 32) * 15], start: 0.06, time: HOME, to: seat.at },
      closing,
    );
  };

  const render = (now: number, closing: number): Ink[] => {
    const inks: Ink[] = [];
    if (now >= T.leap && now < T.out) jump.run(now, inks);
    drawWords(now, closing);
    const pooled = now < T.out ? [] : drawPool(now, closing);
    return [...inks, ...pooled, ...row.flatMap((one) => drawFolder(one, { closing, now })), ...drawNext(closing)];
  };
  return { render };
};
