import tokens from "@cela/design/tokens.json" with { type: "json" };
import { range } from "es-toolkit";
import sharp from "sharp";
import type { LookColor } from "../../../shared/types/look.ts";
import { type LeadBody, LeadBlocks } from "./block.ts";
import { Ink } from "./ink.ts";

type Theme = "dark" | "light";
type Shade = Record<"canvas" | "detail" | "eye" | "head" | "ink" | "object", string>;

export interface SheetOptions {
  color: LookColor;
  wears: string[];
}

type Spot = readonly [x: number, y: number];
type Mask = (spot: Spot) => boolean;

const CELL = 160;
const ROW = 210;
const LARGE = 96;
const SMALL = 28;
const SCALE = 1.5;
const HEAD = 32;
const FINE = 12;
const ROOM = 8;
const SIDE = HEAD + 2 * ROOM;
const EYES = { apart: 6, height: 11, white: 4.4, width: 23 };
const REACH = { bottom: 34.5, left: -5, right: 37, top: -7.5 };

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
    .filter(({ at }) => at.fill !== "body")
    .map(({ at, tag }) => {
      const words: Record<string, string> = { detail, none: "none", object };
      const traits = Object.entries(at).map(([name, value]) => `${name}="${words[value] ?? value}"`);
      return `<${tag} ${traits.join(" ")}/>`;
    })
    .join("");

const demand = (wear: string): LeadBody => {
  const body = LeadBlocks.bodyOf(wear);
  if (!body) throw new Error("a lead was drawn without its body");
  return body;
};

const leadOf = (wear: string, shade: Shade): string => {
  const { eyes: y, path } = demand(wear);
  const eyes = [HEAD / 2 - EYES.apart, HEAD / 2 + EYES.apart].map(
    (x) =>
      `<circle cx="${x}" cy="${y}" r="${EYES.white}" fill="${shade.eye}"/><circle cx="${x}" cy="${y}" r="1.9" fill="${shade.ink}"/>`,
  );
  return `<g stroke-linejoin="round"><path d="${path}" fill="${shade.head}"/>${eyes.join("")}${partsOf(wear, shade)}</g>`;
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
      const large = placed(lead, { size: LARGE, x: middle - LARGE / 2, y: 34 });
      return `${label}${large}${placed(lead, { size: SMALL, x: middle - SMALL / 2, y: 164 })}`;
    });
    return `<g transform="translate(0 ${row * ROW})"><rect width="${width}" height="${ROW}" fill="${shade.canvas}"/>${cells.join("")}</g>`;
  });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width * SCALE}" height="${2 * ROW * SCALE}" viewBox="0 0 ${width} ${2 * ROW}">${rows.join("")}</svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
};

const sheetOf = (inner: string): Buffer =>
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${SIDE * FINE}" height="${SIDE * FINE}" viewBox="${-ROOM} ${-ROOM} ${SIDE} ${SIDE}"><g stroke-linejoin="round">${inner}</g></svg>`,
  );

const maskOf = async (inner: string): Promise<Mask> => {
  const alpha = await sharp(sheetOf(inner)).ensureAlpha().extractChannel(3).raw().toBuffer();
  const at = (place: number): number => Math.floor((place + ROOM) * FINE);
  return ([x, y]) => (alpha[at(y) * SIDE * FINE + at(x)] ?? 0) > 127;
};

const LINES = range(-ROOM * 2, (HEAD + ROOM) * 2).map((half) => half / 2);
const GRID: Spot[] = LINES.flatMap((y) => LINES.map((x) => [x, y] as const));

const shareOf = (spots: Spot[], isIn: Mask): number => spots.filter(isIn).length / spots.length;

const boxOf = async (inner: string): Promise<typeof REACH> => {
  const { info } = await sharp(sheetOf(inner)).trim().toBuffer({ resolveWithObject: true });
  const edgeAt = (trimmed = 0): number => -ROOM - trimmed / FINE;
  const [left, top] = [edgeAt(info.trimOffsetLeft), edgeAt(info.trimOffsetTop)] as const;
  return { bottom: top + info.height / FINE, left, right: left + info.width / FINE, top };
};

const faultsOf = async (wear: string): Promise<string[]> => {
  const { eyes, path } = demand(wear);
  const [body, rest] = [`<path d="${path}"/>`, partsOf(wear, { detail: "#000000", object: "#000000" })];
  const [isBody, isRest, box] = await Promise.all([maskOf(body), maskOf(rest), boxOf(body + rest)]);
  const middle = HEAD / 2;
  const room = GRID.filter(([x, y]) => Math.abs(x - middle) <= EYES.width / 2 && Math.abs(y - eyes) <= EYES.height / 2);
  const whites = room.filter(([x, y]) => Math.hypot(Math.abs(x - middle) - EYES.apart, y - eyes) <= EYES.white);
  const isPast = box.left < REACH.left || box.top < REACH.top || box.right > REACH.right || box.bottom > REACH.bottom;
  const isApart = !!rest && !GRID.some((spot) => isBody(spot) && isRest(spot));
  const [cut, hidden] = [1 - shareOf(room, isBody), shareOf(whites, isRest)].map((share) => Math.round(share * 100));
  const [left, right, top, bottom] = [box.left, box.right, box.top, box.bottom].map((edge) => edge.toFixed(1));
  return [
    ...(isPast ? [`it reaches from x ${left} to ${right} and from y ${top} to ${bottom}, past the canvas.`] : []),
    ...(isApart ? ["the object doesn't touch the body."] : []),
    ...((cut ?? 0) > 8 ? [`${cut}% of the room for the eyes lies outside the body.`] : []),
    ...((hidden ?? 0) > 15 ? [`the object covers ${hidden}% of the eyes.`] : []),
  ];
};

export const LeadSheets = { faultsOf, picture };
