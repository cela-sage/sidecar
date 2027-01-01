import { setImmediate as breathe } from "node:timers/promises";
import { Json } from "../../../../lib/json.ts";
import { splitLines } from "../../../../lib/text.ts";
import { ReadOn, type Piece } from "../../conversation/row/read-on.ts";
import { Uses } from "../../conversation/worked/use.ts";
import { Prices } from "../price.ts";
import { SpendHours, type FileRead } from "./hours.ts";
import { SpendPaces } from "./pace.ts";
import { SpendPlaces, type PlaceOf } from "./place.ts";
import type { Unread } from "./transcripts.ts";

interface Counting {
  piece: Piece;
  placeOf: PlaceOf;
  transcript: Unread;
}

export interface CountOptions {
  isWanted?: () => boolean;
}

const countPiece = ({ piece, placeOf, transcript }: Counting): FileRead => {
  const { conversation, isOwn, path, read } = transcript;
  const page = SpendHours.open(placeOf);
  const pace = SpendPaces.from(read.pace);
  for (const line of splitLines(piece.text)) {
    const entry = Json.recordOf(line);
    if (!entry) continue;
    const said = Uses.of(entry);
    const at = Date.parse(String(entry.timestamp));
    const spender = { at, conversation, cwd: Json.text(entry.cwd) ?? "" };
    const isReply = !!said && at > 0 && said.use.output + said.use.newInput + said.use.cacheReads > 0;
    const isNew = isReply && page.say({ ...spender, said });
    if (!isOwn) continue;
    const isHeard = isReply && entry.isSidechain !== true;
    const heard = isHeard ? { isNew, model: Prices.nameOf(said.billed.model) ?? "" } : undefined;
    for (const stretch of pace.hear(entry, heard)) page.work({ ...spender, ...stretch });
  }
  const now: FileRead = {
    file: read.file,
    ...ReadOn.placeAt(path, piece.end),
    ...(isOwn ? { pace: pace.saved() } : {}),
  };
  page.keep(now);
  return now;
};

/** Counts what each transcript holds past where it was read, a piece at a time, and keeps each piece in one step. */
const count = async (unread: Unread[], { isWanted = () => true }: CountOptions = {}): Promise<void> => {
  let looked: PlaceOf | undefined;
  const placeOf: PlaceOf = (spender) => (looked ??= SpendPlaces.look())(spender);
  for (let transcript of unread) {
    const next = (): Piece | undefined => ReadOn.pieceAt({ path: transcript.path, from: transcript.read.offset });
    for (let piece = next(); piece; piece = next()) {
      if (!isWanted()) return;
      transcript = { ...transcript, read: countPiece({ piece, placeOf, transcript }) };
      await breathe();
    }
  }
};

export const SpendCount = { count };
