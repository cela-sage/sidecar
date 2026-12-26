import { Agent } from "@cela/design";
import {
  actor,
  blend,
  blink,
  boxOf,
  circle,
  Ease,
  glance,
  hop,
  mix,
  openStage,
  ring,
  share,
  show,
  spring,
  standIn,
  type Actor,
  type Film,
  type Glance,
  type Ink,
  type Pose,
  type Stage,
  type Who,
} from "@cela/design/film";

import { between, bodyOf, FACE, without, type Spot } from "./body";
import { LEAVE, RETURN } from "./timing";

export type PartingKind = "leave" | "return";

export interface Parting {
  /** How far the little one's place has moved since the film began, in pixels. */
  driftOf: () => Spot;
  kind: PartingKind;
  lead: Who;
}

interface Times {
  leaves: number;
  length: number;
  returns: number;
}

const SHEET = 180;
const LOST = 0.25;
const ROUND = 0.54;
const TIMES: Record<PartingKind, Times> = {
  leave: { leaves: 0, length: LEAVE.end, returns: Infinity },
  return: { leaves: -60, length: RETURN.end, returns: 0 },
};
const GLIDE = { damping: 0.82, hz: 1 };
const WIDE = 1.12;
/** Its eyes sit high, so looking up any further they leave its head. */
const UP = 12;
/** Straight up it would leave through the top of the head, so it goes by the corner. */
const CORNER = -0.29 * Math.PI;

/** A face without its body, which is ink here. */
const faceOnly = (stage: Stage, who: Who): Actor => {
  const face = actor(stage.cast, who);
  for (const body of face.node.querySelectorAll(":scope > g > path")) body.remove();
  return face;
};

/** A drop slips off the lead and wakes up as a little one, and goes back in when the job is done. */
export const parting =
  ({ driftOf, kind, lead }: Parting) =>
  (root: HTMLElement): Film => {
    const { leaves, length, returns } = TIMES[kind];
    const real = root.querySelector<HTMLElement>('[data-film="lead"]') ?? undefined;
    const stage = openStage(root, (real?.offsetWidth ?? FACE) / SHEET);
    const [big, little] = [real, root.querySelector('[data-film="little"]') ?? undefined].map((node) =>
      boxOf(node, stage),
    );
    if (!big || !little) throw new Error("A parting needs a lead and a little one");
    const stand = { big: standIn(root, "lead"), husk: standIn(root, "husk"), little: standIn(root, "little") };

    const hue = Agent.hue(Agent.colorOf(lead));
    if (hue) stage.svg.querySelector(":scope > path")?.setAttribute("fill", hue);
    const [leadFace, littleFace] = [
      faceOnly(stage, lead),
      faceOnly(stage, { color: lead.color, name: ROLE_NAME.OA, rank: "aide" }),
    ];
    const tile = leadFace.silhouette;
    const [large, small] = [big.width, little.width];
    const drop = small * ROUND;
    const isAbove = little.y + small / 2 < big.y - large / 2;
    const angle = isAbove ? CORNER : Math.atan2(little.y - big.y, little.x - big.x);
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const turn = Math.round((angle / (2 * Math.PI)) * tile.length + tile.length) % tile.length;
    const edge = ((tile[turn] ?? FACE / 2) * large) / FACE;
    const out = (far: number): [number, number] => [big.x + cos * far, big.y + sin * far];
    const parted = edge + drop + large * 0.34;
    const isFalling = little.y > out(parted)[1];
    const over: [number, number] = isAbove
      ? [big.x + large * 1.5, mix(little.y, big.y, 0.45)]
      : [mix(little.x, big.x, 0.5), little.y - large * 1.2];
    const lost = Math.min(LOST, (small / large) ** 2);

    const aim = Math.atan2(little.y - big.y, little.x - big.x);
    const upTo = (sine: number): number => Math.min(UP, -26 * sine);
    const toLittle: Glance = [0, 30 * Math.cos(aim), upTo(Math.sin(aim))];
    const toLead: Glance = [0, -30 * Math.cos(aim), 26 * Math.sin(aim)];
    const at = ([, yaw, pitch]: Glance, when: number): Glance => [when, yaw, pitch];
    const leadLooks: Glance[] = [
      [-Infinity, 0, 0],
      [leaves, 30 * cos, upTo(sin)],
      at(toLittle, leaves + LEAVE.bud + 0.35),
      [leaves + LEAVE.hop + 0.75, 0, 0],
      at(toLittle, returns + 0.1),
      [returns + RETURN.leap + 0.1, 24 * cos, isFalling ? UP : upTo(sin)],
      [returns + RETURN.meet + 0.55, 0, 0],
    ];
    const littleLooks: Glance[] = [
      [-Infinity, 0, 0],
      at(toLead, leaves + LEAVE.wake + 0.3),
      [leaves + LEAVE.hop + 0.7, 0, 0],
      at(toLead, returns + 0.05),
    ];

    const placeNow = (): Spot => {
      const [x, y] = driftOf();
      return [little.x + x / stage.unit, little.y + y / stage.unit];
    };

    /** One glide from inside the lead to its place, so it never stops on the way. */
    const spotAt = (time: number): [number, number] => {
      const way = spring(time - LEAVE.bud, GLIDE);
      const place = placeNow();
      const [first, last] = [between([out(edge - drop * 0.9), out(parted)], way), between([out(parted), place], way)];
      const [x, y] = between([first, last], way);
      return [x, isFalling ? Math.min(y, place[1]) : y];
    };
    const farAt = (time: number): number => {
      const [x, y] = spotAt(time);
      return Math.hypot(x - big.x, y - big.y);
    };
    let snap: number = LEAVE.bud;
    while (snap < LEAVE.wake && farAt(snap) < edge + drop * 1.3) snap += 1 / 240;

    /** Where the drop is until it wakes up: slipping out on a short neck, then on its own. */
    const leaving = (since: number): { inks: Ink[]; spot: [number, number]; size: number; speed: number } => {
      const spot = spotAt(since);
      const [ax, ay] = spotAt(since - 0.012);
      const size = drop * mix(0.7, 1, Ease.out(share(since, LEAVE.bud, snap - LEAVE.bud)));

      const inks: Ink[] = [];
      const strand = share(farAt(since), edge + drop * 0.55, drop * 0.75);
      if (strand > 0 && since < snap) {
        const waist = size * mix(0.5, 0.06, Ease.out(strand));
        const root = size * mix(0.6, 0.3, strand);
        const neck = between([out(edge * 0.8), spot], 0.5);
        inks.push({ from: [...out(edge * 0.8), root], to: [...neck, waist] });
        inks.push({ from: [...neck, waist], to: [...spot, root] });
      }
      return { inks, size, speed: Math.hypot(spot[0] - ax, spot[1] - ay) / 0.012, spot };
    };

    const leadPose = (now: number): Partial<Pose> => {
      const [since, home] = [now - leaves, now - returns];
      const perk = Math.sin(Math.PI * share(since, 0, LEAVE.bud + 0.3));
      const jelly = 0.05 * ring(since - snap, { decay: 6, hz: 2.4 });
      const nod = 0.07 * ring(since - LEAVE.hop - 0.12, { decay: 9, hz: 2.6 });
      const gulp = -0.14 * ring(home - RETURN.meet, { decay: 6, hz: 2.3 });
      const curious = Ease.inOut(share(since, 0.05, 0.2)) * (1 - Ease.inOut(share(since, LEAVE.wake + 0.4, 0.3)));
      const blinks = [blink(since, LEAVE.hop + 0.72), blink(home, RETURN.meet), blink(home, RETURN.meet + 0.95)];
      return {
        ...glance(leadLooks, now),
        lid: Math.min(mix(1, WIDE, curious), ...blinks),
        squash: 0.045 * perk + jelly - nod + gulp,
      };
    };

    const leadSize = (now: number): number => {
      const [since, home] = [now - leaves, now - returns];
      const given = lost * Ease.inOut(share(since, LEAVE.bud, snap - LEAVE.bud));
      const back = spring(since - snap - 0.1, { damping: 0.7, hz: 1.5 });
      const fed = home > RETURN.meet ? lost * (1 - spring(home - RETURN.meet - 0.12, { damping: 0.6, hz: 1.4 })) : 0;
      return without(large, given * (1 - back)) + (Math.sqrt(1 + Math.max(0, fed)) - 1) * large;
    };

    const littleAt = (now: number, inks: Ink[]): void => {
      const [since, home] = [now - leaves, now - returns];
      if (since < LEAVE.bud || home > RETURN.meet + 0.12) return littleFace.act({ opacity: 0, size: 0, x: 0, y: 0 });
      const { inks: strands, size, speed, spot } = leaving(since);
      inks.push(...strands);

      const formed = spring(since - LEAVE.wake, { damping: 0.5, hz: 2.4 });
      const curled = Ease.inOut(share(home, RETURN.crouch, RETURN.leap - RETURN.crouch));
      const flight = share(home, RETURN.leap - 0.04, RETURN.meet - RETURN.leap + 0.1) ** 1.25;
      const [rise, fall] = [between([spot, over], flight), between([over, [big.x, big.y]], flight)];
      const [x, y] = between([rise, fall], flight);
      const sunk = 1 - 0.75 * share(home, RETURN.meet - 0.1, 0.2);
      const shape = blend(circle(FACE * ROUND * (size / drop)), littleFace.silhouette, formed * (1 - curled));
      const open = since > LEAVE.wake + 0.1 ? spring(since - LEAVE.wake - 0.1, { damping: 0.55, hz: 3.4 }) : 0;
      const shut = 1 - share(home, RETURN.crouch + 0.08, 0.1);
      const jump = hop(since - LEAVE.hop, 6);
      const landing = -0.1 * ring(since - LEAVE.wake, { decay: 8, hz: 2.8 });
      const crouch = -0.16 * share(home, RETURN.crouch - 0.12, 0.2) * (1 - share(home, RETURN.leap - 0.05, 0.08));
      const pose: Partial<Pose> = {
        ...glance(littleLooks, now),
        lid: Math.min(blink(since, LEAVE.wake + 0.5), blink(since, LEAVE.end - 0.35)),
        lift: jump.lift,
        squash: jump.squash + crouch + (since < LEAVE.hop ? landing : 0),
      };
      const isFast = since < LEAVE.wake || flight > 0;
      const rush = flight > 0 ? 0.18 * Math.sin(Math.PI * flight) : Math.min(0.3, speed / 4200);
      const toward = flight > 0 ? Math.atan2(fall[1] - rise[1], fall[0] - rise[0]) : angle;
      inks.push(
        bodyOf(
          {
            goo: flight > 0 ? large * 0.3 : large * 0.2,
            knocks: [{ angle: angle + Math.PI, at: leaves + snap, force: 0.09 }],
            pose,
            pull: isFast ? { angle: toward, by: rush } : undefined,
            shape,
            size: small * sunk,
            x,
            y,
          },
          now,
        ),
      );
      littleFace.act({ open: Math.max(0, open * shut), pose, size: small, x, y });
    };

    const render = (now: number): void => {
      const home = now - returns;
      const inks: Ink[] = [];
      const pose = leadPose(now);
      const size = leadSize(now);
      const spot = { x: big.x, y: big.y + (large - size) / 2 };
      inks.push(
        bodyOf(
          {
            goo: large * 0.2,
            knocks: [
              { angle, at: leaves + snap, force: 0.06 },
              { angle, at: returns + RETURN.meet, force: 0.16 },
            ],
            pose,
            shape: tile,
            size,
            ...spot,
          },
          now,
        ),
      );
      littleAt(now, inks);
      stage.pool(inks);
      leadFace.act({ pose, shape: tile, size, ...spot });

      const isOver = now >= length;
      show(stage.svg, isOver ? 0 : 1);
      stand.big(isOver);
      stand.little(isOver && !Number.isFinite(returns));
      stand.husk(home >= RETURN.leap);
    };
    return { length, render };
  };
