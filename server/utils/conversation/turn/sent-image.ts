import z from "zod";
import { Json } from "../../../../lib/json.ts";
import { PastedImages } from "../../../../shared/utils/pasted-images.ts";
import { ReadOn, type Row } from "../row/read-on.ts";
import { rowAt, transcriptOf } from "../list/transcripts.ts";

const Part = z.discriminatedUnion("type", [
  z.object({ type: z.literal("text"), text: z.string() }),
  z.object({ type: z.literal("image"), source: z.object({ media_type: z.string(), data: z.string() }) }),
]);

const Entry = z.object({ type: z.literal("user"), message: z.object({ content: z.array(z.unknown()) }) });

interface Block {
  type: string;
  at: number;
  index: number;
}

interface Pictures {
  waiting: Block[];
  named: Map<string, Block | undefined>;
}

export interface SentImage {
  path: string;
  type?: string;
  bytes?: Buffer;
}

const KEPT_CHATS = 64;

// The picture and its source line are separate messages, so the Nth source line takes the Nth image block waiting.
const take = ({ named, waiting }: Pictures, { at, text }: Row): void => {
  if (!text.includes('"type":"image"') && !text.includes("[Image: source:")) return;
  for (const [index, raw] of (Json.parse(Entry, text)?.message.content ?? []).entries()) {
    const part = Part.safeParse(raw).data;
    if (part?.type === "image") waiting.push({ type: part.source.media_type, at, index });
    if (part?.type !== "text") continue;
    for (const path of PastedImages.sourcesOf(part.text)) {
      const block = waiting.shift();
      if (!named.has(path)) named.set(path, block);
    }
  }
};

const picturesIn = ReadOn.keep<Pictures>({
  begin: () => ({ named: new Map(), waiting: [] }),
  most: KEPT_CHATS,
  take,
});

const bytesOf = (transcript: string, { at, index }: Block): Buffer | undefined => {
  const entry = Entry.safeParse(rowAt(transcript, at)).data;
  const part = Part.safeParse(entry?.message.content[index]).data;
  return part?.type === "image" ? Buffer.from(part.source.data, "base64") : undefined;
};

const find = ({ key, path }: { key: string; path: string }): SentImage | undefined => {
  const transcript = transcriptOf(key)?.path;
  const named = transcript ? picturesIn(transcript).named : undefined;
  if (!transcript || !named?.has(path)) return undefined;
  const block = named.get(path);
  return { path, type: block?.type, bytes: block && bytesOf(transcript, block) };
};

export const SentImages = { find };
