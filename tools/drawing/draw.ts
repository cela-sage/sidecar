import { readFileSync } from "node:fs";
import { colorOf, type Theme } from "../icons/face.ts";
import { faceSvg, type Face } from "./face.ts";

interface Words {
  text: string;
  x: number;
  y: number;
  from?: "start" | "end";
}

export interface Drawing {
  width: number;
  height: number;
  you: { x: number; y: number };
  faces: Face[];
  channel: { x: number; y: number; width: number; height: number };
  arrows: string[];
  dashed: string[];
  names: Words[];
  notes: Words[];
  messageWay: string;
}

const COLORS = [
  "canvas",
  "surface",
  "surface-raised",
  "line-strong",
  "ink",
  "ink-secondary",
  "chief",
  "chief-eye",
  "chief-edge",
  "agent-orchid",
];

const STYLE = `
text { fill: var(--ink); font: 500 15px Geist, system-ui, sans-serif; text-anchor: middle; }
.note { fill: var(--ink-secondary); font-size: 14px; font-weight: 400; }
.start { text-anchor: start; }
.end { text-anchor: end; }
.arrow, .head, .you { fill: none; stroke: var(--line-strong); stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
.arrow { marker-end: url(#head); }
.dashed { stroke-dasharray: 4 4; }
.you { fill: var(--surface); }
.face { --body: var(--agent-orchid); stroke-linejoin: round; }
.body { fill: var(--body); }
.white { fill: var(--canvas); }
.pupil, .message { fill: var(--ink); }
.chief { --body: var(--chief-edge); }
.chief .skin, .chief .pupil { fill: var(--chief); }
.chief .white { fill: var(--chief-eye); }
.eyes { animation: blink 6s infinite; }
.face:nth-of-type(2n) .eyes { animation-delay: -2.3s; }
.face:nth-of-type(3n) .eyes { animation-delay: -4.1s; }
.face:nth-of-type(5n) .eyes { animation-delay: -5.2s; }
@keyframes blink { 0%, 97%, 100% { transform: none; } 98.5% { transform: scaleY(0.05); } }
@media (prefers-reduced-motion: reduce) { .eyes { animation: none; } .message { display: none; } }`;

const HEAD = `<marker id="head" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" markerUnits="userSpaceOnUse" orient="auto"><path class="head" d="M1 1 7 4 1 7"/></marker>`;
const BUBBLE = "M-4-6H4A5.5 5.5 0 0 1 4 5H0L-5 8V4.9A5.5 5.5 0 0 1-4-6Z";

// GitHub shows an svg as a picture, which loads nothing, so the font travels inside it.
const fontOf = (weight: number): string => {
  const file = new URL(import.meta.resolve(`@fontsource/geist/files/geist-latin-${weight}-normal.woff2`));
  return `@font-face { font-family: Geist; font-weight: ${weight}; src: url(data:font/woff2;base64,${readFileSync(file, "base64")}); }`;
};

const colorsOf = (theme: Theme): string =>
  `svg { ${COLORS.map((name) => `--${name}: ${colorOf(name, theme)};`).join(" ")} }`;

const wordsOf = ({ text, x, y, from }: Words, kind = ""): string =>
  `<text class="${kind} ${from ?? ""}" x="${x}" y="${y}">${text}</text>`;

export const draw = (drawing: Drawing, theme: Theme | "device"): string => {
  const { width, height, you, faces, channel, arrows, dashed, names, notes, messageWay } = drawing;
  const colors =
    theme === "device"
      ? [colorsOf("light"), `@media (prefers-color-scheme: dark) { ${colorsOf("dark")} }`]
      : [colorsOf(theme)];
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}">`,
    `<style>\n${[fontOf(400), fontOf(500), ...colors].join("\n")}${STYLE}\n</style>`,
    HEAD,
    `<rect width="${width}" height="${height}" rx="20" style="fill:var(--surface)"/>`,
    `<rect x="${channel.x}" y="${channel.y}" width="${channel.width}" height="${channel.height}" rx="16" style="fill:var(--surface-raised)"/>`,
    ...arrows.map((path) => `<path class="arrow" d="${path}"/>`),
    ...dashed.map((path) => `<path class="arrow dashed" d="${path}"/>`),
    `<path class="message" d="${BUBBLE}"><animateMotion dur="10s" repeatCount="indefinite" calcMode="linear" keyPoints="0;0.5;0.5;1;1" keyTimes="0;0.42;0.5;0.92;1" path="${messageWay}"/></path>`,
    `<circle class="you" cx="${you.x}" cy="${you.y}" r="32"/>`,
    ...faces.map(faceSvg),
    ...names.map((name) => wordsOf(name)),
    ...notes.map((note) => wordsOf(note, "note")),
    `</svg>`,
    ``,
  ].join("\n");
};
