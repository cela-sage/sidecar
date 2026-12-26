import type { Face } from "./face.ts";

export interface Said {
  text: string;
  width: number;
  by: "you" | "lead" | "team";
}

export interface Place {
  way: string;
  x: number;
  y: number;
  from?: "start" | "end";
}

export type Message = Said & Place;

interface MessageOptions {
  message: Message;
  index: number;
  isLast: boolean;
}

interface GazeOptions {
  face: Face;
  name: string;
  messages: Message[];
}

interface Box {
  left: number;
  top: number;
  width: number;
}

const LOOP = 10;
const FIRST = 0.6;
const APART = 0.95;
const GROW = 0.5;
const FADE = 0.25;
const TURN = 0.32;
const EASE = "cubic-bezier(0.2, 0, 0, 1)";
const HEIGHT = 26;
const PAD = 10;
const REACH = 1.7;

const at = (seconds: number): string => `${((100 * seconds) / LOOP).toFixed(2)}%`;

const boxOf = ({ x, y, width, from }: Message): Box => {
  const left = { start: x, end: x - width, middle: x - width / 2 }[from ?? "middle"];
  return { left: left - PAD, top: y - 18, width: width + 2 * PAD };
};

// A message is on for its turn, and the last one stays a little longer, because it is the one that waits for you.
const turnOf = (name: string, stay: number): string => `
@keyframes ${name} { 0% { opacity: 1; transform: scale(0); } ${at(GROW)}, ${at(stay)} { opacity: 1; transform: none; } ${at(stay + FADE)}, 100% { opacity: 0; transform: none; } }
@keyframes ${name}-words { 0%, ${at(stay + FADE)}, 100% { opacity: 1; } ${at(GROW / 4)}, ${at(stay)} { opacity: 0; } }`;

export const MESSAGE_STYLE = `
.message { animation: turn ${LOOP}s var(--turn) ${EASE} infinite backwards; opacity: 0; }
.message path { fill: var(--ink); }
.message.team path { fill: var(--agent-orchid); }
.message.lead path { fill: var(--lead); }
.message text { fill: var(--canvas); font-size: 14px; }
.words { animation: turn-words ${LOOP}s var(--turn) ease-out infinite; }
.last.message { animation-name: last; }
.last.words { animation-name: last-words; }
.gaze { animation: ${LOOP}s ${EASE} infinite; }${turnOf("turn", APART)}${turnOf("last", 2 * APART)}
@media (prefers-reduced-motion: reduce) { .message, .words, .gaze { animation: none; } }`;

/** The words of a message on its line, and the bubble they grow into from the corner next to whoever says it. */
export const messageSvg = ({ message, index, isLast }: MessageOptions): string => {
  const { text, by, way, x, y, from = "" } = message;
  const { left, top, width } = boxOf(message);
  const isFromLeft = Number.parseFloat(way.slice(1)) < left + width / 2;
  const [near, far] = isFromLeft ? [4, 12] : [12, 4];
  const last = isLast ? " last" : "";
  const turn = `--turn: ${(FIRST + index * APART).toFixed(2)}s`;
  const origin = `transform-origin: ${isFromLeft ? left : left + width}px ${top + HEIGHT}px`;
  const bubble = `M${left + 12} ${top}h${width - 24}a12 12 0 0 1 12 12v${HEIGHT - 12 - far}a${far} ${far} 0 0 1-${far} ${far}h-${width - near - far}a${near} ${near} 0 0 1-${near}-${near}v-${HEIGHT - 12 - near}a12 12 0 0 1 12-12z`;
  return [
    `<text class="note words ${from}${last}" style="${turn}" x="${x}" y="${y}">${text}</text>`,
    `<g class="message ${by}${last}" style="${turn}; ${origin}"><path d="${bubble}"/><text class="${from}" x="${x}" y="${y}">${text}</text></g>`,
  ].join("");
};

/** How a face's eyes follow the messages, turning to each one as it grows. */
export const gazeOf = ({ face: { x, y }, name, messages }: GazeOptions): string => {
  const looks = messages.map((message) => {
    const { left, top, width } = boxOf(message);
    const [right, down] = [left + width / 2 - x, top + HEIGHT / 2 - y];
    const scale = REACH / Math.hypot(right, down);
    return `translate(${(right * scale).toFixed(2)}px, ${(down * scale).toFixed(2)}px)`;
  });
  const steps = looks.map((look, index) => {
    const turned = FIRST + index * APART;
    const held = turned + (index === looks.length - 1 ? 2 : 1) * APART;
    return `${at(turned + TURN)}, ${at(held)} { transform: ${look}; }`;
  });
  const end = FIRST + (looks.length + 1) * APART;
  return `@keyframes ${name} { 0%, ${at(FIRST)}, ${at(end + TURN)}, 100% { transform: none; } ${steps.join(" ")} }`;
};
