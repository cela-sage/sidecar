import { actor, openStage, show, waking } from "@cela/design/film";
import type { Actor, Film, Who } from "@cela/design/film";
import { FLIGHT, jump, SETTLE } from "./jump";
import type { Jump } from "./jump";

export interface Move extends Jump {
  /** It wakes up where it stands before it jumps, out of who stood there. */
  isNew?: boolean;
  /** The avatar that sits where it lands. */
  seat: HTMLElement;
  who: Who;
}

export interface OpenFilm {
  /** The avatars standing on the last screen. */
  leaving: HTMLElement[];
  moves: Move[];
}

interface Mover extends Move {
  actor: Actor;
  land: number;
}

/** The organization leaves the last screen of onboarding for its seats in the window: each one gathers, jumps and lands where it will be found from now on. */
export const open = (root: HTMLElement, { leaving, moves }: OpenFilm): Film => {
  const stage = openStage(root);
  const movers: Mover[] = moves.map((move) => ({
    ...move,
    actor: actor(stage.cast, move.who),
    land: move.start + FLIGHT,
  }));
  const length = Math.max(0, ...movers.map(({ land }) => land)) + SETTLE;

  const render = (now: number): void => {
    show(stage.svg, now >= length ? 0 : 1);
    for (const face of leaving) face.style.visibility = "hidden";
    for (const mover of movers) {
      const isSeated = now >= mover.land + SETTLE;
      mover.seat.style.visibility = isSeated ? "" : "hidden";
      mover.actor.act({ ...(mover.isNew ? waking(now) : {}), ...jump(mover, now), opacity: isSeated ? 0 : 1 });
    }
  };
  return { length, render };
};
