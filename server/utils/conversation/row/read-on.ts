import { createHash } from "node:crypto";
import { closeSync, openSync, readSync, statSync } from "node:fs";

export interface Place {
  offset: number;
  seam?: string;
}

export interface Row {
  at: number;
  end: number;
  text: string;
}

export interface Piece {
  text: string;
  end: number;
}

interface Bytes {
  bytes: Buffer;
  end: number;
}

interface Stretch {
  path: string;
  from: number;
  to?: number;
}

interface Kept<State> extends Place {
  size: number;
  mtimeMs: number;
  state: State;
}

export interface Keeping<State> {
  begin: () => State;
  take: (state: State, row: Row) => void;
  most: number;
}

const PIECE_BYTES = 1024 * 1024;
const LONGEST_ROW_BYTES = 256 * 1024 * 1024;
// Rows can end alike, and a row's own id and time sit within its last kilobyte.
const SEAM_BYTES = 1024;
const NEWLINE = 0x0a;
const START: Place = { offset: 0 };

const readBytes = ({ path, from, to }: Required<Stretch>): Buffer | undefined => {
  try {
    const fd = openSync(path, "r");
    try {
      const buffer = Buffer.allocUnsafe(Math.max(0, to - from));
      return buffer.subarray(0, readSync(fd, buffer, 0, buffer.length, from));
    } finally {
      closeSync(fd);
    }
  } catch {
    return undefined;
  }
};

// Whole rows only, so one that is still being written is read on the next pass.
const rowsAt = ({ path, from, to = Infinity }: Stretch): Bytes | undefined => {
  for (let most = PIECE_BYTES; most <= LONGEST_ROW_BYTES; most *= 4) {
    const until = Math.min(to, from + most);
    const bytes = readBytes({ path, from, to: until });
    const whole = bytes ? bytes.lastIndexOf(NEWLINE) + 1 : 0;
    if (bytes && whole) return { bytes: bytes.subarray(0, whole), end: from + whole };
    if (!bytes || bytes.length < most) return undefined;
  }
  return undefined;
};

/** The next whole rows of a transcript, about 1 MB of them, or more where a single row is longer. */
const pieceAt = (stretch: Stretch): Piece | undefined => {
  const piece = rowsAt(stretch);
  return piece && { text: piece.bytes.toString("utf8"), end: piece.end };
};

/** Each whole row from an offset on, with no more than a piece of the file in memory. */
const rows = function* ({ path, from, to }: Stretch): Generator<Row> {
  let at = from;
  for (let piece = rowsAt({ path, from, to }); piece; piece = rowsAt({ path, from: at, to })) {
    const { bytes, end } = piece;
    for (let start = 0; start < bytes.length;) {
      const next = bytes.indexOf(NEWLINE, start) + 1;
      yield { at: at + start, end: at + next, text: bytes.toString("utf8", start, next - 1) };
      start = next;
    }
    at = end;
  }
};

const seamOf = (path: string, offset: number): string | undefined => {
  const bytes = readBytes({ path, from: Math.max(0, offset - SEAM_BYTES), to: offset });
  return bytes && createHash("sha1").update(bytes).digest("base64url");
};

const placeAt = (path: string, offset: number): Place => ({ offset, seam: seamOf(path, offset) });

/** Where to read on, which is the start once the file is no longer the one that was read, such as after a rewind. */
const resume = (path: string, place: Place): Place =>
  place.offset && seamOf(path, place.offset) === place.seam ? place : START;

/** What each transcript comes to, kept for the newest asked about, so a longer one costs only its new rows. */
const keep = <State>({ begin, most, take }: Keeping<State>): ((path: string) => State) => {
  const held = new Map<string, Kept<State>>();
  return (path) => {
    const { mtimeMs = 0, size = 0 } = statSync(path, { throwIfNoEntry: false }) ?? {};
    let known = held.get(path);
    if (known?.size !== size || known.mtimeMs !== mtimeMs) {
      const { offset } = known ? resume(path, known) : START;
      const state = known && offset ? known.state : begin();
      let end = offset;
      for (const row of rows({ path, from: offset, to: size })) {
        take(state, row);
        ({ end } = row);
      }
      known = { ...placeAt(path, end), mtimeMs, size, state };
    }
    held.delete(path);
    held.set(path, known);
    const [oldest] = held.keys();
    if (oldest && held.size > most) held.delete(oldest);
    return known.state;
  };
};

export const ReadOn = { keep, pieceAt, placeAt, resume, rows };
