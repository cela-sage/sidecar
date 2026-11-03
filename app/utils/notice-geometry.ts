export type CardKind = "mention" | "question" | "permission" | "escalation" | "waits" | "login";

export interface Pointer {
  x: number;
  y: number;
}

export interface Viewport {
  width: number;
  height: number;
}

export interface Shape {
  kind: CardKind;
  options: number;
  isFull: boolean;
  isReplying: boolean;
}

export interface Slot {
  top: number;
  height: number;
  scale: number;
  z: number;
}

export type Sight = "away" | "edge" | "out";
export type Wake = "edge" | "whole";
export type Step = "step1" | "step2" | "step3";

const TOP = 54;
const GAP = 8;
const SHOWN = 3;
const BEHIND = { drop: 8, shrink: 0.04 };
const ZONE = { edge: 40, tall: 180, rise: 16, under: 40 };
const CONTROL = "button, a, input, textarea, select, summary, [role=button], [role=tab], [role=menuitem], [contenteditable=true]";

const STACK = { width: 380, right: 16, below: 44 };

const isConfirmation = (kind: CardKind): boolean => kind !== "mention";

const isInStack = ({ x, y }: Pointer, { width }: Viewport, height: number): boolean =>
  x >= width - STACK.width - STACK.right && y >= TOP && y <= TOP + height + STACK.below;

const heightOf = ({ kind, options, isFull, isReplying }: Shape): number => {
  if (kind === "mention") return isReplying ? 212 : 168;
  if (kind === "permission") return isFull ? 336 : 168;
  if (kind === "waits" || kind === "login") return 168;
  return options === 4 ? 234 : 198;
};

const layout = (shapes: Shape[], isApart: boolean): { slots: Slot[]; height: number } => {
  const front = shapes[0] ? heightOf(shapes[0]) : 0;
  let below = 0;
  const slots = shapes.map((shape, at): Slot => {
    if (!isApart) return { top: at * BEHIND.drop, height: front, scale: 1 - at * BEHIND.shrink, z: 20 - at };
    const slot = { top: below, height: heightOf(shape), scale: 1, z: 20 - at };
    below += slot.height + GAP;
    return slot;
  });
  const height = isApart ? Math.max(below - GAP, 0) : front + Math.max(shapes.length - 1, 0) * BEHIND.drop;
  return { slots, height };
};

const ordered = <T extends { kind: CardKind; at: string }>(cards: T[]): T[] => {
  const newest = (a: T, b: T): number => (Date.parse(b.at) || 0) - (Date.parse(a.at) || 0);
  const [confirmations, mentions] = [cards.filter((one) => isConfirmation(one.kind)), cards.filter((one) => !isConfirmation(one.kind))];
  return [...confirmations.sort(newest), ...mentions.sort(newest)];
};

const stepOf = ({ x, y }: Pointer, { width }: Viewport): Step | undefined => {
  const right = width - x;
  const within = (top: number, bottom: number): boolean => y >= top && y < bottom;
  if (right <= ZONE.edge && within(TOP, TOP + ZONE.tall)) return "step2";
  if (right > ZONE.edge && right <= ZONE.edge * 2 && within(TOP - ZONE.rise, TOP + ZONE.tall)) return "step1";
  if (right <= ZONE.edge * 2 && within(TOP + ZONE.tall, TOP + ZONE.tall + ZONE.under)) return "step3";
  return undefined;
};

const wakeAt = ({ point, win, sight, stackHeight }: { point: Pointer; win: Viewport; sight: Sight; stackHeight: number }): Wake | undefined => {
  const step = stepOf(point, win);
  if (step === "step2") return "whole";
  const onEdge = sight === "edge" && win.width - point.x <= ZONE.edge && point.y >= TOP && point.y < TOP + stackHeight;
  if (onEdge) return "whole";
  return step ? "edge" : undefined;
};

export const NoticeGeometry = { CONTROL, GAP, SHOWN, TOP, heightOf, isConfirmation, isInStack, layout, ordered, stepOf, wakeAt };
