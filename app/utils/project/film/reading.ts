import {
  actor,
  blend,
  blink,
  CHIEF,
  circle,
  Ease,
  folder,
  folderShape,
  glance,
  hop,
  leap,
  mix,
  openStage,
  ring,
  rippled,
  scaled,
  share,
  show,
  spring,
  standIn,
} from "@cela/design/film";
import type { Film, Folder, Glance, Ink, Knock, Point, Stage } from "@cela/design/film";
import type { FolderReadState } from "~~/shared/types/project";
import type { ReadingPace } from "./pace";

export interface ReadFolder {
  name: string;
  /** Where its icon sat on the step before. */
  from?: Point;
}

export interface Reading {
  pace: ReadingPace;
  /** Chief of Staff over the folders, where it jumps from. */
  chief: { at: Point; size: number };
  folders: ReadFolder[];
  /** Holds the face that the drawn one stands in for. */
  scene: HTMLElement;
  /** Asked on every frame, because how long a folder takes is Claude's to say. */
  statesOf: () => { isDone: boolean; reads: FolderReadState[] };
}

interface Piece extends ReadFolder {
  at: number;
  drawn: Folder;
  home: Point;
}

interface Fall {
  home: number;
  now: number;
  to: Point;
}

/** How far Chief of Staff presses down before it jumps, which Domains picks up. */
export const CROUCH = 0.16;

const SIZE = { from: 116, to: 156 };
const COME = 0.52;
const FALL = 0.46;
const CLOSE = 0.5;
const LABEL_MIN = 88;
const HOURS = 6 * 60 * 60;

/** Where Chief of Staff sits once it has read everything, and how large it is by then. Domains starts from here. */
export const readingEnd = ({
  height,
  width,
}: Pick<Stage, "height" | "width">): { radius: number; x: number; y: number } => ({
  radius: (SIZE.to / 32) * 15,
  x: width / 2,
  y: height * 0.665,
});

/** Each folder fills with ink while Sidecar reads it, then falls into Chief of Staff, who is as large as what it has read. */
export const reading = (root: HTMLElement, { chief: before, folders, pace, scene, statesOf }: Reading): Film => {
  const stage = openStage(root);
  const { x: middle, y: seat } = readingEnd(stage);
  const shelf = stage.height * 0.436;
  const reach = Math.min(172, (stage.width - 264) / Math.max(1, folders.length));
  const scale = Math.min(12.4, reach / 13);
  const pieces: Piece[] = folders.map(({ from, name }, at) => ({
    at,
    drawn: folder(stage.back, name, `${stage.uid}-r${at}`),
    from,
    home: from ?? [middle, shelf + 60],
    name,
  }));
  const chief = actor(stage.cast, CHIEF);
  const tile = scaled(chief.silhouette, 1 / 15);
  const realChief = standIn(scene, CHIEF.name);
  const rise = leap({
    from: before.at,
    radius: (now) => mix((before.size / 32) * 15, (SIZE.from / 32) * 15, Ease.out(share(now, 0.1, 0.5))),
    shape: (now) => blend(tile, circle(1), Ease.inOut(share(now, 0, 0.16))),
    start: 0.08,
    to: [middle, seat],
  });
  const shape = folderShape();

  // The row closes up around what is left, so it always hangs over Chief of Staff.
  const homesAt = (now: number): number[] => {
    const room = pieces.map(({ at }) => 1 - Ease.inOut(share(now, pace.landOf(at) - FALL + 0.08, CLOSE)));
    let total = 0;
    for (const own of room) total += own;
    let left = middle - (total / 2) * reach;
    return room.map((own) => {
      left += own * reach;
      return left - (own * reach) / 2;
    });
  };

  const looksAt = (now: number): Glance[] => {
    const homes = homesAt(now);
    const swing = Math.floor(now * 2) % 2 ? 7 : -7;
    const open = pieces.filter(({ at }) => pace.isOpen(at, now)).at(-1);
    if (open)
      return [
        [0, 0, 0],
        [now - 0.25, ((homes[open.at] ?? middle) - middle) / 15 + swing, 22],
      ];
    if (!pace.isProposing(now)) return [[0, 0, 0]];
    const beat = (now - pace.proposingAt()) % 3.2;
    return [
      [0, 0, 0],
      [0.1, -20, 16],
      [0.9, 20, 18],
      [1.8, 0, 0],
    ].map(([at = 0, yaw = 0, pitch = 0]) => [now - beat + at, yaw, pitch]);
  };

  // A folder is an icon in a row, then hangs over Chief of Staff, then stretches as it is pulled in.
  const drawPiece = ({ at, drawn, home: from }: Piece, { home, now, to: [x, y] }: Fall): Ink | undefined => {
    const { full, land, start } = pace.of(at);
    const fall = share(now, land - FALL, FALL);
    show(drawn.node, fall < 1 ? 1 : 0);
    if (fall >= 1) return undefined;
    const come = Ease.inOut(share(now, 0.03 * at, COME));
    const isOpen = pace.isOpen(at, now);
    drawn.fill(pace.levelOf(at, now), now + at);
    const lift = 7 * Ease.out(share(now, start, 0.25)) + 9 * spring(now - full, { damping: 0.4, hz: 3 });
    const pop = 1 + 0.07 * ring(now - full, { decay: 9, hz: 3.4 });
    const size = mix(1, scale, come) * mix(1, 0.3, Ease.in(fall)) * pop;
    const aim = (Math.atan2(y - shelf, x - home) * 180) / Math.PI - 90;
    const angle = mix(isOpen ? 1.6 * Math.sin((now - start) * 5) : 0, aim, Ease.inOut(share(fall, 0, 0.7)));
    const long = Math.sqrt(1 + 0.45 * Math.sin(fall * Math.PI) * fall);
    const px = mix(mix(from[0], home, come), x, fall ** 1.5);
    const py = mix(mix(from[1], shelf, come) - 40 * Math.sin(come * Math.PI) - lift, y, fall ** 2.2);
    drawn.put({ angle, scale: size / long, scaleY: size * long, x: px, y: py });
    drawn.label(reach < LABEL_MIN ? 0 : share(come, 0.6, 0.4) * (1 - share(fall, 0.35, 0.3)));
    if (fall < 0.45) return undefined;
    const turn = (angle * Math.PI) / 180;
    return { angle: turn + Math.PI / 2, goo: 60, shape: scaled(shape, size * 0.97), stretch: long, turn, x: px, y: py };
  };

  const render = (now: number): void => {
    const { isDone, reads } = statesOf();
    realChief(false);
    pace.hear({ isDone, now, reads });
    const homes = homesAt(now);
    const knocks: Knock[] = pieces
      .filter(({ at }) => now > pace.landOf(at) - 0.04 && now < pace.landOf(at) + 1.4)
      .map(({ at }) => ({
        angle: Math.atan2(shelf - seat, (homes[at] ?? middle) - middle),
        at: pace.landOf(at) - 0.04,
        force: 0.13,
      }));
    let taken = 0;
    for (const { at } of pieces) taken += Ease.out(share(now, pace.landOf(at) - 0.05, 0.3)) / pieces.length;
    const size = mix(SIZE.from, SIZE.to, taken);
    let [x, y] = rise.at(now);
    for (const { angle, at } of knocks) {
      const push = 22 * ring(now - at, { decay: 7, hz: 2.4 });
      x -= Math.cos(angle) * push;
      y -= Math.sin(angle) * push;
    }
    const inks = pieces.flatMap((one) => drawPiece(one, { home: homes[one.at] ?? middle, now, to: [x, y] }) ?? []);
    const formed = share(now, 0.42, 0.4);
    if (formed <= 0) rise.run(now, inks);
    const soft = blend(circle(15), chief.silhouette, spring(now - 0.42, { damping: 0.55, hz: 2.6 }));
    const body = rippled(soft, knocks, now);
    if (formed > 0 && inks.length) inks.push({ goo: 60, shape: scaled(body, (size / 32) * 0.98), x, y });
    const leaving = pace.leavingAt();
    const crouch = Ease.inOut(share(now, leaving, 0.2));
    chief.act({
      open: now > 0.55 ? spring(now - 0.55, { damping: 0.6, hz: 3.4 }) * (1 - share(now, leaving + 0.06, 0.12)) : 0,
      opacity: formed > 0 ? 1 : 0,
      pose: {
        ...glance(looksAt(now), now, 11),
        ...hop(now - leaving + 0.6, 0),
        lid: Math.min(1, ...pieces.map(({ at }) => blink(now, pace.landOf(at) - 0.03)), blink(now % 4.1, 3)),
        squash: 0.02 * Math.sin(now * 3.4) - CROUCH * crouch,
      },
      ...((knocks.length || formed < 1) && { shape: body }),
      size,
      x,
      y,
    });
    stage.pool(inks);
  };
  return { length: HOURS, render };
};
