export interface Spring {
  readonly at: number;
  kick: (speed: number) => void;
  to: (goal: number) => void;
}
export interface SpringOptions {
  at: number;
  damping: number;
  stiffness: number;
}
export interface SpringsOptions {
  draw: () => void;
  isCalm: boolean;
}

const STEP = 0.004;
const LONGEST = 0.05;
const NEAR = 0.001;

/** Springs drawn together once a frame, for as long as one of them still moves. */
export const openSprings = ({ draw, isCalm }: SpringsOptions): ((options: SpringOptions) => Spring) => {
  const moves: ((seconds: number) => boolean)[] = [];
  let frame = 0;
  let last = 0;

  const tick = (now: number): void => {
    const seconds = Math.min(LONGEST, (now - last) / 1000);
    last = now;
    const isMoving = moves.map((move) => move(seconds)).some(Boolean);
    draw();
    frame = isMoving ? requestAnimationFrame(tick) : 0;
  };
  const wake = (): void => {
    if (frame) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  };

  return ({ damping, stiffness, ...start }) => {
    let { at } = start;
    let goal = at;
    let speed = 0;
    moves.push((seconds) => {
      for (let left = seconds; left > 0; left -= STEP) {
        const step = Math.min(STEP, left);
        speed += ((goal - at) * stiffness - speed * damping) * step;
        at += speed * step;
      }
      if (Math.abs(goal - at) > NEAR || Math.abs(speed) > NEAR) return true;
      [at, speed] = [goal, 0];
      return false;
    });
    return {
      get at() {
        return at;
      },
      kick: (by) => {
        if (!isCalm) speed += by;
        wake();
      },
      to: (next) => {
        goal = next;
        if (isCalm) [at, speed] = [goal, 0];
        wake();
      },
    };
  };
};
