import type { InkAvatarLook, InkAvatarPart } from "@cela/design/utils/ink-avatar";
import sharp from "sharp";
import type { AgentFace } from "../../../shared/types/conversation/status.ts";
import type { Role } from "../../../shared/types/workstream/state.ts";
import { AgentRanks } from "../../../shared/utils/look/rank.ts";
import { FaceEyes } from "./eyes.ts";
import { Ink } from "./ink.ts";
import { Oklab } from "./oklab.ts";
import { InkTokens, type Theme } from "./token.ts";

export interface Sitter {
  face: AgentFace;
  role?: Role;
}

export type Portrait = Record<Theme, Buffer>;

interface Shade {
  body: string;
  leaf: string;
  pupil: string;
  white: string;
}

interface Drawing {
  look: InkAvatarLook;
  theme: Theme;
}

const EDGE = 256;
const MARGIN = 12;
const ROOM = 10;
const SIDE = 32 + 2 * ROOM;
const SCALE = 8;
const MOST_KEPT = 64;
const DARKEST = 0.55;
const PALEST = 0.8;

const kept = new Map<string, Promise<Portrait>>();

const lookOf = ({ face: { born, name, ...look }, role }: Sitter): InkAvatarLook => ({
  ...Ink.look(born ?? name, AgentRanks.of(role)),
  ...look,
});

const leafOf = (body: string, theme: Theme): string =>
  Oklab.moved(body, ([l, a, b]) => [l + (theme === "light" ? -0.08 : 0.07), a - 0.1, b + 0.1]);

const shadeOf = ({ look: { color }, theme }: Drawing): Shade => {
  const colorOf = (name: string): string => InkTokens.color(name, theme);
  const onPale = { pupil: colorOf("chief"), white: colorOf("chief-eye") };
  if (color === "ink") return { ...onPale, body: colorOf("chief-edge"), leaf: colorOf("chief-edge") };
  const isLogo = color.startsWith("#");
  const body = isLogo
    ? Oklab.moved(color, ([l, a, b]) => [Math.max(DARKEST, theme === "light" ? Math.min(l, PALEST) : l), a, b])
    : colorOf(`agent-${color}`);
  const eyes = isLogo ? onPale : { pupil: colorOf("ink"), white: colorOf("canvas") };
  return { ...eyes, body, leaf: leafOf(body, theme) };
};

const wornOf = ({ look: { shape, wear }, theme }: Drawing, body: string): string => {
  const [ink, canvas] = [InkTokens.color("ink", theme), InkTokens.color("canvas", theme)];
  const words: Record<string, string> = {
    dark: theme === "light" ? ink : canvas,
    detail: Oklab.mix({ color: body, into: canvas, share: 0.76 }),
    none: "none",
    object: Oklab.mix({ color: body, into: ink, share: 0.5 }),
  };
  const partOf = ({ at, tag }: InkAvatarPart): string => {
    const traits = Object.entries(at).map(([name, value]) => `${name}="${words[value] ?? value}"`);
    return `<${tag} ${traits.join(" ")}/>`;
  };
  const head = Ink.head(shape, wear);
  const [right, down] = head?.wear ?? [0, Ink.spec.rig.wear];
  const parts = Ink.parts(wear).filter(({ at }) => at.fill !== "body");
  const middle = FaceEyes.of(Ink.look("any")).y;
  const lenses = (head?.lenses ?? []).map(
    (side) =>
      `<circle cx="${16 + side}" cy="${head?.middle ?? middle}" r="${Ink.spec.rig.lens}" fill="none" stroke="${words.object}" stroke-width="2"/>`,
  );
  return `${lenses.join("")}<g transform="translate(${right} ${down})">${parts.map(partOf).join("")}</g>`;
};

const svgOf = (drawing: Drawing): string => {
  const { look, theme } = drawing;
  const head = Ink.head(look.shape, look.wear);
  if (!head) throw new Error(`Ink has no ${look.shape}`);
  const { body, leaf, pupil, white } = shadeOf(drawing);
  const { pupils, whites } = FaceEyes.of(look);
  const { edge } = Ink.spec.rig;
  const skin = `<path d="${head.path}" fill="${InkTokens.color("chief", theme)}" transform="translate(16 16) scale(${edge}) translate(-16 -16)"/>`;
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${SIDE * SCALE}" height="${SIDE * SCALE}" viewBox="${-ROOM} ${-ROOM} ${SIDE} ${SIDE}"><g stroke-linejoin="round">`,
    head.leaf ? `<path d="${head.leaf}" fill="${leaf}"/>` : "",
    `<path d="${head.path}" fill="${body}"/>`,
    look.color === "ink" ? skin : "",
    `<g fill="${white}">${whites}</g><g fill="${pupil}">${pupils}</g>`,
    look.wear ? wornOf(drawing, body) : "",
    `</g></svg>`,
  ].join("");
};

const pngOf = async (drawing: Drawing): Promise<Buffer> => {
  const room = EDGE - 2 * MARGIN;
  const face = await sharp(Buffer.from(svgOf(drawing)))
    .trim()
    .toBuffer();
  const background = { alpha: 0, b: 0, g: 0, r: 0 };
  return sharp(face)
    .resize(room, room, { background, fit: "contain" })
    .extend({ background, bottom: MARGIN, left: MARGIN, right: MARGIN, top: MARGIN })
    .png()
    .toBuffer();
};

const draw = async (look: InkAvatarLook): Promise<Portrait> => {
  const [dark, light] = await Promise.all([pngOf({ look, theme: "dark" }), pngOf({ look, theme: "light" })]);
  return { dark, light };
};

/** An agent's face as a picture, for a place outside the page that draws it live. */
const of = (sitter: Sitter): Promise<Portrait> => {
  const look = lookOf(sitter);
  const key = JSON.stringify(look);
  const drawing = kept.get(key) ?? draw(look);
  kept.set(key, drawing);
  const [oldest = key] = kept.keys();
  if (kept.size > MOST_KEPT) kept.delete(oldest);
  return drawing;
};

export const Portraits = { of };
