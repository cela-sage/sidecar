import { actor, blink, Ease, glance, hop, openStage, ring, share, waking } from "@cela/design/film";
import type { Act, Actor, Film, Glance, Pose, Who } from "@cela/design/film";
import { jump } from "../film/jump";
import { leaveChart, type LeaveColumn, type LeaveSeat } from "./chart";
import { goingHome } from "./home";
import { greetingAt, type LeavePace, type LeaveStates } from "./pace";
import { leavingPeople, type Landing } from "./people";

/** A project's lead in the sidebar. */
export interface LeaveLead {
  seat: LeaveSeat;
  who: Who;
}

export interface LeaveFilm {
  columns: LeaveColumn[];
  folders: string[];
  lead: LeaveLead;
  /** The lead of the next project, once the user goes on to one. */
  nextOf: () => LeaveLead | undefined;
  pace: LeavePace;
  /** Asked on every frame, because how long a removal takes is the server's to say. */
  statesOf: () => LeaveStates;
}

const SCREEN = { height: 900, width: 1440 };
const HOURS = 6 * 60 * 60;
const FLY = 0.25;
const MELT = 0.2;
const MELTED = 0.22;
const BEAT = 4.6;
const WAKES = 0.66;

/**
 * The first run backwards. The organization jumps out of the sidebar into its chart, everyone runs back into its lead
 * as they are removed, and the ink lets the project's folders out again.
 */
export const leave = (root: HTMLElement, options: LeaveFilm): Film => {
  const { folders, nextOf, pace, statesOf } = options;
  const unit = Math.min(root.offsetWidth / SCREEN.width, root.offsetHeight / SCREEN.height);
  const stage = openStage(root, unit);
  const seated = ({ at: [x, y], size, ...seat }: LeaveSeat): LeaveSeat => ({
    ...seat,
    at: [x / unit, y / unit],
    size: size / unit,
  });
  const columns = options.columns.map(({ name, people }) => ({
    name,
    people: people.map((one) => ({ ...one, seat: seated(one.seat) })),
  }));
  const chart = leaveChart(columns, stage);
  const { at: top, size } = chart.lead;
  const seat = seated(options.lead.seat);
  const people = leavingPeople(stage, { chart, columns, pace });
  const lead = actor(stage.cast, options.lead.who);
  let nextLead: Actor | undefined;
  const count = columns.flatMap((one) => one.people).length;
  const wave = greetingAt(count);
  const nextSeat = (): LeaveSeat | undefined => {
    const next = nextOf();
    return next && seated(next.seat);
  };
  const home = goingHome(stage, {
    folders,
    melted: { at: top, radius: (size / 32) * 15 },
    scene: root,
    seatOf: nextSeat,
  });

  // It looks around while it waits, and at whoever comes up to it.
  const looksAt = (now: number, landings: Landing[]): Pick<Pose, "pitch" | "yaw"> => {
    const melting = pace.meltingAt() - 0.3;
    if (!landings.length)
      return glance(
        [
          [0, 0, -10],
          [0.3, -20, -16],
          [1.7, 20, -16],
          [3.2, 0, -8],
        ],
        now % BEAT,
      );
    return glance(
      [[0, 0, -16], ...landings.map(({ at, side }): Glance => [at - 0.6, side * 24, -18]), [melting, 0, 0]],
      now,
    );
  };

  const standing = (now: number): Act => {
    const flying = jump({ from: seat.at, height: 40, size: [seat.size, size], start: FLY, to: top }, now);
    const landings = people
      .landings()
      .filter(({ at }) => at < now + 1)
      .toSorted((a, b) => a.at - b.at);
    const melted = now - pace.meltingAt();
    const gone = Ease.inOut(share(melted, 0, MELT));
    let [fed, jolt] = [0, 0];
    for (const { at } of landings) {
      fed += Ease.out(share(now, at, 0.18)) / Math.max(1, count);
      jolt += ring(now - at, { decay: 8, hz: 3 });
    }
    const { lift, squash } = hop(now - wave, 5);
    const pose = {
      ...looksAt(now, landings),
      lid: blink(now % BEAT, 2.6),
      lift,
      squash: squash + 0.1 * jolt - 0.1 * gone,
    };
    return {
      form: 1 - gone,
      open: 1 - share(melted, 0, 0.1),
      opacity: melted < MELTED && (seat.isSeen || now >= FLY) ? 1 : 0,
      pose: now < wave ? flying.pose : pose,
      size: flying.size * (1 + 0.1 * fed),
      x: flying.x,
      y: flying.y,
    };
  };

  const wake = ({ seat: from, who }: LeaveLead, now: number): void => {
    const {
      at: [x, y],
      size: width,
    } = seated(from);
    nextLead ??= actor(stage.cast, who);
    nextLead.act({ ...waking(now), color: 1, size: width, x, y });
  };

  const render = (now: number): void => {
    pace.hear(now, statesOf());
    const closing = now - pace.closingAt();
    const next = closing >= WAKES ? nextOf() : undefined;
    lead.act(standing(now));
    if (next) wake(next, closing - WAKES);
    stage.pool([...people.render(now), ...home.render(now - pace.meltingAt(), closing)]);
  };
  return { length: HOURS, render };
};
