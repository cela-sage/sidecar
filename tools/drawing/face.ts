import type { InkAvatarLook, InkAvatarPart } from "@cela/design/utils/ink-avatar";
import { whiteAt } from "../icons/face.ts";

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

const eyesOf = ({ eyes, shape, wear }: InkAvatarLook): string => {
  const { InkAvatar } = globalThis;
  const eye = InkAvatar.spec.eyes[eyes];
  const head = InkAvatar.head(shape, wear);
  if (!eye || !head) throw new Error(`Drawing: Ink has no ${shape} or no ${eyes} eyes`);
  const y = (head.middle ?? 16) - (head.lift ?? InkAvatar.spec.rig.eyeLift);
  const sides = [-eye.offset, eye.offset];
  const whites = (eye.joined ? [0] : sides).map((side) => {
    const isRight = side > 0;
    const white = isRight && eye.other ? eye.other.white : eye.white;
    return whiteAt({ white, x: 16 + side, y, isMirrored: isRight && eye.mirror });
  });
  const pupils = (eye.single ? [0] : sides).map((side) => {
    const radius = side > 0 && eye.other ? eye.other.pupil : eye.pupil;
    return `<circle cx="${16 + side}" cy="${y + (eye.pupilY ?? 0)}" r="${radius}"/>`;
  });
  const parts = [`<g class="white">${whites.join("")}</g>`, `<g class="pupil">${pupils.join("")}</g>`];
  return `<g class="eyes" style="transform-origin:16px ${y}px">${parts.join("")}</g>`;
};

/** A face, whose eyes move by the keyframes named `gaze`. */
export const faceSvg = ({ look, x, y, size }: Face, gaze: string): string => {
  const { InkAvatar } = globalThis;
  const head = InkAvatar.head(look.shape, look.wear);
  if (!head) throw new Error(`Drawing: Ink has no ${look.shape}`);
  const { edge, wear } = InkAvatar.spec.rig;
  const [right, down] = head.wear ?? [0, wear];
  const worn = InkAvatar.parts(look.wear).filter((part) => part.at.fill !== "body");
  const isChief = look.color === "ink";
  const inside = `translate(16 16) scale(${edge}) translate(-16 -16)`;
  return [
    `<g class="face${isChief ? " chief" : ""}" transform="translate(${x - size / 2} ${y - size / 2}) scale(${size / 32})">`,
    `<path class="body" d="${head.path}"/>`,
    ...(isChief ? [`<path class="skin" d="${head.path}" transform="${inside}"/>`] : []),
    `<g class="gaze" style="animation-name:${gaze}">${eyesOf(look)}</g>`,
    ...(worn.length ? [`<g transform="translate(${right} ${down})">${worn.map(partOf).join("")}</g>`] : []),
    `</g>`,
  ].join("");
};
