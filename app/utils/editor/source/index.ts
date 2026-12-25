import type * as Blocks from "./blocks.ts";
import { EditorBlocks } from "./blocks.ts";
import { EditorSave } from "./save.ts";
import { EditorShow } from "./show.ts";

export const EditorSource = { open: EditorBlocks.open, show: EditorShow.show, write: EditorSave.write };

export namespace EditorSource {
  export type Codec = Blocks.Codec;
  export type Opened = Blocks.Opened;
}

export { SourceBlock } from "./held.ts";
