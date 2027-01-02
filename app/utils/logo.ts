import { chunk } from "es-toolkit";

const SIDE = 24;
const DARK = 80;
const PALE = 200;
const SOLID = 200;

const pixelsOf = (image: HTMLImageElement): number[][] => {
  const canvas = new OffscreenCanvas(SIDE, SIDE);
  const pen = canvas.getContext("2d");
  if (!pen || new URL(image.src, location.href).origin !== location.origin) return [];
  pen.drawImage(image, 0, 0, SIDE, SIDE);
  return chunk([...pen.getImageData(0, 0, SIDE, SIDE).data], 4);
};

/** A logo of one near-black or near-white shade with nothing behind it, which one of the two themes would hide. */
const isPlain = (image: HTMLImageElement): boolean => {
  const pixels = pixelsOf(image);
  const solid = pixels.filter(([, , , alpha = 0]) => alpha > SOLID).map((pixel) => pixel.slice(0, 3));
  if (!solid.length || solid.length > pixels.length * 0.9) return false;
  return solid.every((pixel) => Math.max(...pixel) < DARK) || solid.every((pixel) => Math.min(...pixel) > PALE);
};

export const Logo = { isPlain };
