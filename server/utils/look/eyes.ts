import type { InkAvatarLook, InkAvatarSpec } from "@cela/design/utils/ink-avatar";
import { Ink } from "./ink.ts";

interface WhiteAt {
  white: InkAvatarSpec["eyes"][string]["white"];
  x: number;
  y: number;
  isMirrored?: boolean;
}

export interface DrawnEyes {
  pupils: string;
  whites: string;
  y: number;
}

const whiteAt = ({ white, x, y, isMirrored }: WhiteAt): string => {
  if (white.circle) return `<circle cx="${x}" cy="${y}" r="${white.circle}"/>`;
  if (white.rect) {
    const [width, height, rx] = white.rect;
    return `<rect x="${x - width / 2}" y="${y - height / 2}" width="${width}" height="${height}" rx="${rx}"/>`;
  }
  return `<path transform="translate(${x} ${y})${isMirrored ? " scale(-1 1)" : ""}" d="${white.path ?? ""}"/>`;
};

/** The eyes of a face that looks straight ahead, as they stand on its 32 units. */
const of = ({ eyes, shape, wear }: InkAvatarLook): DrawnEyes => {
  const eye = Ink.spec.eyes[eyes];
  const head = Ink.head(shape, wear);
  if (!eye || !head) throw new Error(`Ink has no ${shape} or no ${eyes} eyes`);
  const y = (head.middle ?? 16) - (head.lift ?? Ink.spec.rig.eyeLift);
  const sides = [-eye.offset, eye.offset];
  const whites = (eye.joined ? [0] : sides).map((side) => {
    const isRight = side > 0;
    const white = isRight && eye.other ? eye.other.white : eye.white;
    return whiteAt({ white, x: 16 + side, y, isMirrored: isRight && !!eye.mirror });
  });
  const pupils = (eye.single ? [0] : sides).map((side) => {
    const radius = side > 0 && eye.other ? eye.other.pupil : eye.pupil;
    return `<circle cx="${16 + side}" cy="${y + (eye.pupilY ?? 0)}" r="${radius}"/>`;
  });
  return { pupils: pupils.join(""), whites: whites.join(""), y };
};

export const FaceEyes = { of };
