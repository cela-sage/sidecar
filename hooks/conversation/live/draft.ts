import type { TurnStepChunk } from "claude-code";

import type { LiveBlock } from "../../../shared/types/conversation/turn/live";

interface Open extends LiveBlock {
  index: number;
}

// Thinking runs long and the chat shows where it has got to, so only its end goes out.
const THINKING_CHARS = 2000;

let blocks: Open[] = [];

const isContent = (chunk: TurnStepChunk): chunk is Extract<TurnStepChunk, { index: number }> => "index" in chunk;

export const Draft = {
  /** The chunk opens a block, so it wants the time. */
  isOpening: (chunk: TurnStepChunk): boolean => isContent(chunk) && blocks.at(-1)?.index !== chunk.index,

  /** Whether the draft reads any different for the chunk. A lower index is the reply starting over after a retry. */
  add(chunk: TurnStepChunk, at: number): boolean {
    if (!isContent(chunk)) return false;
    blocks = blocks.filter(({ index }) => index <= chunk.index);
    const open = blocks.at(-1);
    if (chunk.kind === "tool") {
      blocks.push({ index: chunk.index, kind: "tool", at, text: chunk.name, ref: chunk.id });
      return true;
    }
    if (chunk.kind === "input" || !chunk.text) return false;
    if (open?.index === chunk.index) open.text += chunk.text;
    else blocks.push({ index: chunk.index, kind: chunk.kind, at, text: chunk.text });
    return true;
  },

  /** A reply's rows land in its own order, so the row of one block ends every block before it. */
  land(kind: string): void {
    const at = blocks.findIndex((one) => one.kind === kind);
    blocks = blocks.slice(at + 1);
  },

  clear(): boolean {
    const had = blocks.length > 0;
    blocks = [];
    return had;
  },

  now: (): LiveBlock[] =>
    blocks.map(({ kind, at, text, ref }) => ({
      kind,
      at,
      text: kind === "thinking" ? text.slice(-THINKING_CHARS) : text,
      ...(ref ? { ref } : {}),
    })),
};
