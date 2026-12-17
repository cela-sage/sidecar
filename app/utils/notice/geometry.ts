export type CardKind =
  "mention" | "question" | "permission" | "blocked" | "escalation" | "waits" | "login" | "stopped" | "dismiss";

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
  grow: number;
  lineChars?: number;
}

export interface Sample {
  at: number;
  x: number;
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
const ZONE = { edge: 40, tall: 180, rise: 16, side: 64, under: 64 };
const SWIPE = { lock: 8, share: 0.4, flick: 0.11, endMs: 120, friction: 0.25, window: 100, fade: 0.85 };
const CONTROL =
  "button, a, input, textarea, select, summary, [role=button], [role=tab], [role=menuitem], [contenteditable=true]";

const STACK = { width: 380, right: 16, below: 44 };

const isConfirmation = (kind: CardKind): boolean => kind !== "mention";

export interface NoticeGeometryInStackOptions {
  pointer: Pointer;
  viewport: Viewport;
  height: number;
}

const isInStack = ({ pointer: { x, y }, viewport: { width }, height }: NoticeGeometryInStackOptions): boolean =>
  x >= width - STACK.width - STACK.right && y >= TOP && y <= TOP + height + STACK.below;

const LINE = { oneRow: 60, one: 30, two: 46 };

const lineRoom = (chars = 0): number => {
  if (!chars) return 0;
  return chars > LINE.oneRow ? LINE.two : LINE.one;
};

const ROWS = { shown: 4, height: 26 };

const rowsRoom = (rows: number, isFull: boolean): number => {
  if (rows < 2) return 0;
  return ROWS.height * (isFull ? rows + (rows > ROWS.shown ? 1 : 0) : Math.min(rows, ROWS.shown + 1));
};

const TARGETS = { base: 144, row: 30, more: 26, line: 24 };

const targetsRoom = ({ options: rows, isFull, lineChars = 0 }: Shape): number => {
  const shown = isFull ? rows : Math.min(rows, ROWS.shown);
  const more = rows > ROWS.shown && !isFull ? TARGETS.more : 0;
  const line = lineChars ? TARGETS.line * (lineChars > LINE.oneRow ? 2 : 1) : 0;
  return TARGETS.base + TARGETS.row * shown + more + line;
};

const baseOf = (shape: Shape): number => {
  const { kind, options, isFull, isReplying, lineChars } = shape;
  if (kind === "dismiss") return targetsRoom(shape);
  if (kind === "stopped") return 168 + rowsRoom(options, isFull);
  if (kind === "mention") return isReplying ? 212 : 168;
  if (kind === "permission" || kind === "blocked") return isFull ? 336 : 168 + lineRoom(lineChars);
  if (kind === "waits" || kind === "login") return 168;
  return options === 4 ? 234 : 198;
};

const heightOf = (shape: Shape): number => baseOf(shape) + shape.grow;

const growOf = ({ shape, room, limit }: { shape: Shape; room: number; limit: number }): number =>
  Math.max(Math.min(room, limit - baseOf({ ...shape, grow: 0 })), 0);

const pulled = (raw: number): number => (raw >= 0 ? raw : raw * SWIPE.friction);

const fadeOf = (offset: number, width: number): number => 1 - Math.min(Math.max(offset, 0) / width, 1) * SWIPE.fade;

const velocityOf = (samples: Sample[]): number => {
  const last = samples.at(-1);
  const first = samples.find((one) => last && one.at >= last.at - SWIPE.window);
  return last && first && last.at > first.at ? (last.x - first.x) / (last.at - first.at) : 0;
};

const isSwiped = ({ offset, width, velocity }: { offset: number; width: number; velocity: number }): boolean =>
  offset >= SWIPE.lock && (offset >= width * SWIPE.share || velocity > SWIPE.flick);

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
  const [confirmations, mentions] = [
    cards.filter((one) => isConfirmation(one.kind)),
    cards.filter((one) => !isConfirmation(one.kind)),
  ];
  return [...confirmations.sort(newest), ...mentions.sort(newest)];
};

const stepOf = ({ x, y }: Pointer, { width }: Viewport): Step | undefined => {
  const right = width - x;
  const within = (top: number, bottom: number): boolean => y >= top && y < bottom;
  if (right <= ZONE.edge && within(TOP, TOP + ZONE.tall)) return "step2";
  if (right > ZONE.edge && right <= ZONE.edge + ZONE.side && within(TOP - ZONE.rise, TOP + ZONE.tall)) return "step1";
  if (right <= ZONE.edge + ZONE.side && within(TOP + ZONE.tall, TOP + ZONE.tall + ZONE.under)) return "step3";
  return undefined;
};

const wakeAt = ({
  point,
  win,
  sight,
  stackHeight,
}: {
  point: Pointer;
  win: Viewport;
  sight: Sight;
  stackHeight: number;
}): Wake | undefined => {
  const step = stepOf(point, win);
  if (sight !== "edge") return step ? "edge" : undefined;
  const onEdge = win.width - point.x <= ZONE.edge && point.y >= TOP && point.y < TOP + stackHeight;
  if (step === "step2" || onEdge) return "whole";
  return step ? "edge" : undefined;
};

export const NoticeGeometry = {
  CONTROL,
  GAP,
  SHOWN,
  SWIPE,
  TOP,
  fadeOf,
  growOf,
  heightOf,
  isConfirmation,
  isInStack,
  isSwiped,
  layout,
  ordered,
  pulled,
  stepOf,
  velocityOf,
  wakeAt,
};
