import type * as Blocks from "./blocks.ts";
import { EditorBlocks } from "./blocks.ts";
import type * as Save from "./save.ts";
import { EditorSave } from "./save.ts";

export const EditorSource = { doc: EditorBlocks.doc, open: EditorBlocks.open, write: EditorSave.write };

export namespace EditorSource {
  export type Codec = Blocks.Codec;
  export type Opened = Blocks.Opened;
  export type Saved = Save.Saved;
}

export { SourceBlock } from "./source-block.ts";
