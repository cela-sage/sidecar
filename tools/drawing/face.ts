import type { InkAvatarLook, InkAvatarPart } from "@cela/design/utils/ink-avatar";
import { FaceEyes } from "../../server/utils/look/eyes.ts";

export interface Face {
  look: InkAvatarLook;
  x: number;
  y: number;
  size: number;
}

// Ink mixes a drawing's two other shades from its wearer's colour, in `ink-avatar.js`.
const SHADES: Partial<Record<string, string>> = {
  object: "color-mix(in oklab, var(--body) 50%, var(--ink))",
  detail: "color-mix(in oklab, var(--body) 76%, var(--canvas))",
};

const partOf = ({ tag, at: { fill = "none", stroke = "none", ...at } }: InkAvatarPart): string => {
  const traits = Object.entries(at).map(([name, value]) => `${name}="${value}"`);
  return `<${tag} ${traits.join(" ")} style="fill:${SHADES[fill] ?? fill};stroke:${SHADES[stroke] ?? stroke}"/>`;
};

const eyesOf = (look: InkAvatarLook): string => {
  const { pupils, whites, y } = FaceEyes.of(look);
  return `<g class="eyes" style="transform-origin:16px ${y}px"><g class="white">${whites}</g><g class="pupil">${pupils}</g></g>`;
};

export const faceSvg = ({ look, x, y, size }: Face, gaze: string): string => {
  const { InkAvatar } = globalThis;
  const head = InkAvatar.head(look.shape, look.wear);
  if (!head) throw new Error(`Drawing: Ink has no ${look.shape}`);
  const { wear } = InkAvatar.spec.rig;
  const { leaf } = head;
  const [right, down] = head.wear ?? [0, wear];
  const worn = InkAvatar.parts(look.wear).filter((part) => part.at.fill !== "body");
  const isLead = look.color.startsWith("#");
  return [
    `<g class="face${isLead ? " lead" : ""}" transform="translate(${x - size / 2} ${y - size / 2}) scale(${size / 32})">`,
    ...(leaf ? [`<path style="fill:${InkAvatar.leaf(look.color) ?? "var(--body)"}" d="${leaf}"/>`] : []),
    `<path class="body" d="${head.path}"/>`,
    `<g class="gaze" style="animation-name:${gaze}">${eyesOf(look)}</g>`,
    ...(worn.length ? [`<g transform="translate(${right} ${down})">${worn.map(partOf).join("")}</g>`] : []),
    `</g>`,
  ].join("");
};
