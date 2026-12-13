import type * as Blocks from "./blocks.ts";
import { EditorBlocks } from "./blocks.ts";
import { EditorSave } from "./save.ts";

export const EditorSource = { doc: EditorBlocks.doc, open: EditorBlocks.open, write: EditorSave.write };

export namespace EditorSource {
  export type Codec = Blocks.Codec;
  export type Opened = Blocks.Opened;
}

export { BlockTone, EditorNodes } from "./nodes.ts";
export { Proposal } from "./proposal.ts";
export { EditorCommand, type EditorKind, type EditorMark, type EditorQuote } from "./commands.ts";
export { SourceBlock } from "./source-block.ts";
