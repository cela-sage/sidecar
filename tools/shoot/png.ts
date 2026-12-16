import { inflateSync } from "node:zlib";

export interface Pixels {
  width: number;
  height: number;
  channels: number;
  data: Uint8Array;
}

const SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const CHANNELS: Partial<Record<number, number>> = { 2: 3, 6: 4 };

interface Neighbours {
  left: number;
  up: number;
  corner: number;
}

const paeth = ({ left, up, corner }: Neighbours): number => {
  const guess = left + up - corner;
  const toLeft = Math.abs(guess - left);
  const toUp = Math.abs(guess - up);
  const toCorner = Math.abs(guess - corner);
  if (toLeft <= toUp && toLeft <= toCorner) return left;
  return toUp <= toCorner ? up : corner;
};

const predicted = (filter: number, near: Neighbours): number => {
  if (filter === 1) return near.left;
  if (filter === 2) return near.up;
  if (filter === 3) return (near.left + near.up) >> 1;
  if (filter === 4) return paeth(near);
  return 0;
};

// Chrome writes 8-bit RGB or RGBA with no interlace, which is all this reads, so the shoot needs no image package.
const decode = (file: Buffer): Pixels => {
  if (!file.subarray(0, 8).equals(SIGNATURE)) throw new Error("png: not a PNG file");
  let width = 0;
  let height = 0;
  let channels = 0;
  const parts: Buffer[] = [];
  for (let at = 8; at < file.length;) {
    const length = file.readUInt32BE(at);
    const kind = file.toString("latin1", at + 4, at + 8);
    const body = file.subarray(at + 8, at + 8 + length);
    if (kind === "IHDR") {
      width = body.readUInt32BE(0);
      height = body.readUInt32BE(4);
      channels = CHANNELS[body[9] ?? -1] ?? 0;
      if (body[8] !== 8 || !channels || body[12] !== 0)
        throw new Error("png: only 8-bit RGB or RGBA with no interlace");
    }
    if (kind === "IDAT") parts.push(body);
    if (kind === "IEND") break;
    at += 12 + length;
  }
  const raw = inflateSync(Buffer.concat(parts));
  const stride = width * channels;
  const data = new Uint8Array(stride * height);
  for (let row = 0; row < height; row += 1) {
    const filter = raw[row * (stride + 1)] ?? 0;
    const line = row * (stride + 1) + 1;
    const out = row * stride;
    for (let x = 0; x < stride; x += 1) {
      const value = raw[line + x] ?? 0;
      const left = x >= channels ? (data[out + x - channels] ?? 0) : 0;
      const up = row ? (data[out + x - stride] ?? 0) : 0;
      const corner = row && x >= channels ? (data[out + x - stride - channels] ?? 0) : 0;
      data[out + x] = (value + predicted(filter, { left, up, corner })) & 0xff;
    }
  }
  return { width, height, channels, data };
};

export const Png = { decode };
