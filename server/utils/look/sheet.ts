import tokens from "@cela/design/tokens.json" with { type: "json" };
import sharp from "sharp";
import type { LookColor } from "../../../shared/types/look.ts";
import { Ink } from "./ink.ts";

type Theme = "dark" | "light";
type Shade = Record<"canvas" | "detail" | "eye" | "head" | "ink" | "object", string>;

export interface SheetOptions {
  color: LookColor;
  wears: string[];
}

const CELL = 150;
const ROW = 200;
const LARGE = 96;
const SMALL = 28;
const SCALE = 1.5;
const HEAD = 32;
const TOP = 14;
const FINE = 20;
const ROOM = 8;

const tokenOf = (name: string, theme: Theme): string => {
  const value = tokens.color.tokens.find((one) => one.name === name)?.value;
  const color = typeof value === "string" ? value : value?.[theme];
  if (!color) throw new Error(`Ink has no colour ${name}`);
  return color;
};

interface Mixing {
  color: string;
  into: string;
  share: number;
}

const mixed = ({ color, into, share }: Mixing): string => {
  const at = (hex: string, place: number): number => Number.parseInt(hex.slice(1 + place * 2, 3 + place * 2), 16);
  const parts = [0, 1, 2].map((place) => Math.round(at(color, place) * share + at(into, place) * (1 - share)));
  return `#${parts.map((part) => part.toString(16).padStart(2, "0")).join("")}`;
};

const shadeOf = (color: LookColor, theme: Theme): Shade => {
  const [head, ink, canvas] = [`agent-${color}`, "ink", "canvas"].map((name) => tokenOf(name, theme));
  if (!head || !ink || !canvas) throw new Error("Ink has no colours");
  return {
    canvas: tokenOf("surface", theme),
    detail: mixed({ color: head, into: canvas, share: 0.76 }),
    eye: canvas,
    head,
    ink,
    object: mixed({ color: head, into: ink, share: 0.5 }),
  };
};

const partsOf = (wear: string, { detail, object }: Pick<Shade, "detail" | "object">): string =>
  Ink.parts(wear)
    .map(({ at, tag }) => {
      const words: Record<string, string> = { detail, none: "none", object };
      const traits = Object.entries(at).map(([name, value]) => `${name}="${words[value] ?? value}"`);
      return `<${tag} ${traits.join(" ")}/>`;
    })
    .join("");

// Stands on the canvas that the brief describes, so a drawing's own numbers fit.
const leadOf = (wear: string, shade: Shade): string => {
  const { head, eye, ink } = shade;
  const eyes = [9, 23].map(
    (x) => `<circle cx="${x}" cy="25" r="4.4" fill="${eye}"/><circle cx="${x}" cy="25" r="1.9" fill="${ink}"/>`,
  );
  const body = `<rect y="${TOP}" width="${HEAD}" height="23" rx="7" fill="${head}"/>`;
  return `${body}${eyes.join("")}<g stroke-linejoin="round">${partsOf(wear, shade)}</g>`;
};

const placed = (inner: string, { size, x, y }: { size: number; x: number; y: number }): string =>
  `<g transform="translate(${x} ${y}) scale(${size / HEAD})">${inner}</g>`;

const picture = ({ color, wears }: SheetOptions): Promise<Buffer> => {
  const width = Math.max(wears.length, 2) * CELL;
  const rows = (["dark", "light"] as const).map((theme, row) => {
    const shade = shadeOf(color, theme);
    const cells = wears.map((wear, at) => {
      const lead = leadOf(wear, shade);
      const middle = at * CELL + CELL / 2;
      const label = `<text x="${at * CELL + 12}" y="24" font-family="sans-serif" font-size="14" fill="${shade.ink}">${at + 1}</text>`;
      const large = placed(lead, { size: LARGE, x: middle - LARGE / 2, y: 20 });
      return `${label}${large}${placed(lead, { size: SMALL, x: middle - SMALL / 2, y: 150 })}`;
    });
    return `<g transform="translate(0 ${row * ROW})"><rect width="${width}" height="${ROW}" fill="${shade.canvas}"/>${cells.join("")}</g>`;
  });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width * SCALE}" height="${2 * ROW * SCALE}" viewBox="0 0 ${width} ${2 * ROW}">${rows.join("")}</svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
};

const faultsOf = async (wear: string): Promise<string[]> => {
  const flat = partsOf(wear, { detail: "#000000", object: "#000000" });
  const side = HEAD + 2 * ROOM;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${side * FINE}" height="${side * FINE}" viewBox="${-ROOM} ${-ROOM} ${side} ${side}"><g stroke-linejoin="round">${flat}</g></svg>`;
  const { info } = await sharp(Buffer.from(svg)).trim().toBuffer({ resolveWithObject: true });
  const top = -ROOM - (info.trimOffsetTop ?? 0) / FINE;
  const [width, foot] = [info.width / FINE, top + info.height / FINE];
  return [
    ...(top < 0 ? [`it rises to y ${top.toFixed(1)}, above the canvas.`] : []),
    ...(top > 5 ? [`it only rises to y ${top.toFixed(1)}, so it is too low.`] : []),
    ...(foot < TOP + 0.5 ? [`it ends at y ${foot.toFixed(1)}, so it floats above the head.`] : []),
    ...(foot > 18 && width < 28 ? [`it goes down to y ${foot.toFixed(1)}, over the eyes.`] : []),
    ...(width < 10 ? [`it is only ${width.toFixed(1)} wide.`] : []),
  ];
};

export const LeadSheets = { faultsOf, picture };
