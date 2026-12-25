import "@cela/design/utils/ink-avatar";
import type { InkAvatarApi, InkAvatarSpec } from "@cela/design/utils/ink-avatar";
import tokens from "@cela/design/tokens.json" with { type: "json" };
import z from "zod";

declare global {
  var InkAvatar: InkAvatarApi;
}

export type Theme = "dark" | "light";

export interface FaceOptions {
  theme: Theme;
  ground: "tile" | "square";
  inset?: number;
}

interface EyeAt {
  white: InkAvatarSpec["eyes"][string]["white"];
  x: number;
  y: number;
  isMirrored?: boolean;
}

export const colorOf = (name: string, theme: Theme): string => {
  const value = tokens.color.tokens.find((token) => token.name === name)?.value;
  const color = typeof value === "string" ? value : value?.[theme];
  if (!color) throw new Error(`Icon: Ink has no colour ${name}`);
  return color;
};

export const whiteAt = ({ white, x, y, isMirrored }: EyeAt): string => {
  if (white.circle) return `<circle cx="${x}" cy="${y}" r="${white.circle}"/>`;
  if (white.rect) {
    const [width, height, rx] = white.rect;
    return `<rect x="${x - width / 2}" y="${y - height / 2}" width="${width}" height="${height}" rx="${rx}"/>`;
  }
  return `<path transform="translate(${x} ${y})${isMirrored ? " scale(-1 1)" : ""}" d="${white.path ?? ""}"/>`;
};

// The Chief of Staff in the idle still pose, which faces front, so each eye sits at the face point plus its offset.
export const iconSvg = ({ theme, ground, inset = 0 }: FaceOptions): string => {
  const { spec } = globalThis.InkAvatar;
  const look = globalThis.InkAvatar.look("Chief of Staff", "chief");
  const { yaw = 0, pitch = 0 } = spec.states.idle?.still ?? {};
  if (yaw || pitch) throw new Error("Icon: the idle still pose turns the head, and the icon draws it facing front");
  const { edge: inside, eyeLift } = z.object({ edge: z.number(), eyeLift: z.number() }).parse(spec.rig);
  const silhouette = spec.silhouettes[look.shape];
  const eye = spec.eyes[look.eyes];
  if (!silhouette || !eye) throw new Error(`Icon: the avatar spec has no ${look.shape} or no ${look.eyes} eyes`);
  const [skin, iris, edge] = [colorOf("chief", theme), colorOf("chief-eye", theme), colorOf("chief-edge", theme)];
  const y = 16 - eyeLift;
  const sides = [-eye.offset, eye.offset];
  const whites = (eye.joined ? [0] : sides).map((ox) => whiteAt({ white: eye.white, x: 16 + ox, y })).join("");
  const pupils = sides.map((ox) => `<circle cx="${16 + ox}" cy="${y + (eye.pupilY ?? 0)}" r="${eye.pupil}"/>`).join("");
  const shape = ground === "tile" ? `<path d="${silhouette.path}"/>` : `<rect width="32" height="32"/>`;
  const inner = `translate(16 16) scale(${inside}) translate(-16 -16)`;
  const scale = (1024 - 2 * inset) / 32;
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">`,
    `  <g transform="translate(${inset} ${inset}) scale(${scale})">`,
    `    <g fill="${edge}">${shape}</g>`,
    ...(edge === skin ? [] : [`    <g fill="${skin}" transform="${inner}">${shape}</g>`]),
    `    <g fill="${iris}">${whites}</g>`,
    `    <g fill="${skin}">${pupils}</g>`,
    `  </g>`,
    `</svg>`,
    ``,
  ].join("\n");
};
