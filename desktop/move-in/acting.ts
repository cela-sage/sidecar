import { actor, CHIEF, place } from "@cela/design/film";
import { openSprings } from "./springs";

export interface Props {
  back: SVGGElement;
  cast: SVGGElement;
  front: SVGGElement;
}
export interface Acting {
  arrive: () => Promise<void>;
  jumpIn: () => Promise<void>;
  jumpOut: () => Promise<void>;
  leave: () => Promise<void>;
  look: (right: number, down: number) => void;
  nod: () => void;
  peek: () => Promise<void>;
}

const FACE = 160;
const FOLDER = { height: 238, up: 176 };
const TURN = { pitch: 26, yaw: 34 };

/** Chief of Staff and the Applications folder, measured from the middle of the window. */
export const openActing = ({ back, cast, front }: Props): Acting => {
  const isCalm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const chief = actor(cast, CHIEF);
  const under = innerHeight / 2 + FOLDER.height;

  const draw = (): void => {
    const open = Math.min(1, here.at);
    chief.act({
      form: open,
      open,
      opacity: Math.min(1, open * 4),
      pose: {
        lid: lid.at,
        pitch: -down.at * TURN.pitch,
        squash: -squash.at,
        yaw: right.at * TURN.yaw,
      },
      size: FACE * here.at * near.at,
      x: 0,
      y: face.at,
    });
    const [scale, scaleY] = [1 + dent.at, 1 - dent.at];
    for (const side of [back, front]) place(side, { scale, scaleY, x: 0, y: folder.at });
  };
  const spring = openSprings({ draw, isCalm });
  const here = spring({ at: 0, damping: 15, stiffness: 260 });
  const near = spring({ at: 1, damping: 22, stiffness: 170 });
  const face = spring({ at: 0, damping: 23, stiffness: 190 });
  const folder = spring({ at: under, damping: 21, stiffness: 190 });
  const squash = spring({ at: 0, damping: 17, stiffness: 420 });
  const dent = spring({ at: 0, damping: 15, stiffness: 380 });
  const right = spring({ at: 0, damping: 24, stiffness: 210 });
  const down = spring({ at: 0, damping: 24, stiffness: 210 });
  const lid = spring({ at: 1, damping: 44, stiffness: 700 });

  const wait = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, isCalm ? ms / 3 : ms));
  const look = (toRight: number, toDown: number): void => {
    right.to(toRight);
    down.to(toDown);
  };
  const blink = async (): Promise<void> => {
    lid.to(0);
    await wait(110);
    lid.to(1);
  };

  const arrive = async (): Promise<void> => {
    here.to(1);
    await wait(500);
    await blink();
  };
  const jumpIn = async (): Promise<void> => {
    folder.to(FOLDER.up);
    face.to(-68);
    look(0, 1);
    await wait(520);
    squash.to(0.16);
    await wait(170);
    squash.to(-0.1);
    face.to(-152);
    look(0, 0.4);
    await wait(230);
    squash.to(0);
    face.to(92);
    near.to(0.92);
    look(0, -0.2);
    await wait(190);
    dent.kick(1.5);
    squash.kick(2.2);
    await wait(420);
  };
  const peek = async (): Promise<void> => {
    look(-1, -0.4);
    await wait(500);
    look(1, -0.4);
    await wait(500);
    look(0, -0.8);
    await blink();
    await wait(300);
  };
  const jumpOut = async (): Promise<void> => {
    squash.to(0.14);
    await wait(130);
    squash.to(0);
    face.to(-44);
    near.to(1);
    look(0, 0);
    dent.kick(-1.2);
    await wait(260);
    folder.to(under);
    face.to(0);
    await wait(420);
  };
  const leave = async (): Promise<void> => {
    look(0, 0);
    here.to(0);
    await wait(300);
  };

  draw();
  return { arrive, jumpIn, jumpOut, leave, look, nod: () => squash.kick(1.1), peek };
};
