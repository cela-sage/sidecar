import type * as Blocks from "./source/blocks.ts";
import { EditorBlocks } from "./source/blocks.ts";
import { EditorSave } from "./source/save.ts";
import { EditorShow } from "./source/show.ts";

export const EditorSource = { open: EditorBlocks.open, show: EditorShow.show, write: EditorSave.write };

export namespace EditorSource {
  export type Codec = Blocks.Codec;
  export type Opened = Blocks.Opened;
}

export { Callout } from "./callout.ts";
export { BlockTone, EditorNodes } from "./nodes.ts";
export { Proposal } from "./proposal.ts";
export { EditorCommand, type EditorKind, type EditorMark } from "./commands.ts";
export { EditorComponents } from "./components.ts";
export { EditorMenu, type EditorRow, type EditorRowSpot } from "./menu.ts";
export { EditorSlash, type EditorSlashKey, type EditorSlashState } from "./slash.ts";
export { SourceBlock } from "./source/held.ts";
export { Toggle } from "./toggle.ts";
export { Monaco } from "./code/monaco.ts";
