import { actor, blink, draw, Ease, glance, hop, pour, route, share, show } from "@cela/design/film";
import type { Actor, Glance, Ink, Point, Pose, Pour, Stage } from "@cela/design/film";
import { jump } from "../film/jump";
import { melt, RUNS } from "../film/lead";
import type { ChartSpot, LeaveChart, LeaveColumn, Leaver } from "./chart";
import { flyAt, greetingAt, LEAVE, seatedAt, type LeavePace } from "./pace";

export interface Landing {
  at: number;
  /** Which side of Chief of Staff they come from, from -1 to 1. */
  side: number;
}

export interface LeavingPeople {
  /** The ink of each one that has started to go, and when it is up. */
  landings: () => Landing[];
  render: (now: number) => Ink[];
}

interface Person extends Leaver, ChartSpot {
  actor: Actor;
  drawWire: (drawn: number) => void;
  nth: number;
  run: Pour;
  time: number;
}

interface Row {
  label: SVGTextElement;
  people: Person[];
}

export interface LeavingPeopleOptions {
  chart: LeaveChart;
  columns: LeaveColumn[];
  pace: LeavePace;
}

const RISE = 90;
const BEAT = 5.2;

const wire = (parent: Element, { points, width }: { points: Point[]; width: number }): Person["drawWire"] => {
  const { d, length } = route(points);
  const node = draw(parent, "path", {
    d,
    fill: "none",
    stroke: "var(--line-strong)",
    "stroke-dasharray": `${length} ${length}`,
    "stroke-width": width,
  });
  return (drawn) => {
    show(node, drawn > 0 ? 1 : 0);
    node.setAttribute("stroke-dashoffset", String(length * (1 - drawn)));
  };
};

/** Everyone jumps out of the sidebar into the chart, and runs up its lines into Chief of Staff once they are removed. */
export const leavingPeople = (stage: Stage, { chart, columns, pace }: LeavingPeopleOptions): LeavingPeople => {
  const [middle] = chart.chief.at;
  const back = draw(stage.back, "g");
  const count = columns.flatMap(({ people }) => people).length;
  const order = columns
    .flatMap(({ people }) => people)
    .toSorted((a, b) => a.seat.at[1] - b.seat.at[1])
    .map(({ key }) => key);
  const [landed, wave] = [seatedAt(count), greetingAt(count)];

  const rows: Row[] = columns.flatMap(({ people }, at) => {
    const column = chart.columns[at];
    if (!column) return [];
    const { label, spots } = column;
    const text = draw(back, "text", {
      class: "ink-film__label",
      "text-anchor": "middle",
      x: label.at[0],
      y: label.at[1],
    });
    text.textContent = label.text;
    const placed = people.flatMap((one, index): Person[] => {
      const spot = spots[index];
      if (!spot) return [];
      const time = spot.isHead ? LEAVE.run.head : LEAVE.run.team;
      return [
        {
          ...one,
          ...spot,
          actor: actor(stage.cast, one.who),
          drawWire: wire(back, { points: spot.wire, width: 1 / stage.unit }),
          nth: order.indexOf(one.key),
          run: pour(stage.back, { radius: spot.size * 0.2, route: spot.route, start: RUNS, time, tip: 15 }),
          time,
        },
      ];
    });
    return [{ label: text, people: placed }];
  });
  const everyone = rows.flatMap(({ people }) => people);

  // They wait on their own beat, so a removal that takes its time never looks stuck.
  const poseAt = ({ at: [x], isHead, nth }: Person, now: number): Partial<Pose> => {
    const inward = x === middle ? 0 : Math.sign(middle - x);
    const own = now + nth * 1.7;
    const beat = own % BEAT;
    const looks: Glance[] = [
      [0, 0, 0],
      [0.2, inward * 16, 18],
      [2.4, 0, 0],
      [3.6, inward * -12, 4],
      [4.6, 0, 0],
    ];
    const greeting = now - wave - 0.05 * nth;
    return {
      ...glance(looks, beat),
      ...hop(greeting, isHead ? 7 : 6),
      lid: Math.min(blink(beat, 1.3), blink(greeting, 0.5)),
    };
  };

  const act = (person: Person, now: number): Ink[] => {
    const { actor: someone, at, key, nth, run, seat, size } = person;
    const start = flyAt(nth, count);
    const gone = now - pace.startOf(key);
    if (gone >= 0) {
      melt({ face: at, now: gone, pose: poseAt(person, now), size, someone });
      const inks: Ink[] = [];
      run.run(gone, inks);
      return inks;
    }
    const flying = jump({ from: seat.at, height: RISE, size: [seat.size, size], start, to: at }, now);
    const isStanding = now >= wave - 0.1;
    someone.act({
      ...flying,
      opacity: seat.isSeen || now >= start ? 1 : 0,
      pose: isStanding ? poseAt(person, now) : flying.pose,
    });
    return [];
  };

  // A line is drawn once its two ends are there, and goes with the last one it holds.
  const drawLines = ({ label, people }: Row, now: number): void => {
    const [head, ...team] = people;
    if (!head) return;
    const drawn = (from: number, ends: number): number =>
      Math.min(Ease.inOut(share(now, from, 0.4)), 1 - Ease.inOut(share(now, ends, 0.4)));
    const leaves = pace.startOf(head.key);
    head.drawWire(drawn(landed - 0.1, leaves + RUNS + 0.1));
    for (const one of team) one.drawWire(drawn(landed + 0.1, pace.startOf(one.key) + RUNS));
    show(label, drawn(landed, leaves - 0.1));
  };

  const landings = (): Landing[] =>
    everyone.map(({ at: [x], key, time }) => ({
      at: pace.startOf(key) + RUNS + time,
      side: Math.max(-1, Math.min(1, (x - middle) / 400)),
    }));

  const render = (now: number): Ink[] => {
    for (const row of rows) drawLines(row, now);
    return everyone.flatMap((person) => act(person, now));
  };
  return { landings, render };
};
