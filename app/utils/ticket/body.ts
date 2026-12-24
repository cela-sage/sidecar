import type { FileContent } from "../../../shared/types/file.ts";
import { TicketSource } from "../../../shared/utils/ticket/source.ts";

export interface TicketPageText {
  /** What it says in words, without its title, since the chat's head has that one. */
  text: string;
  /** It draws something too, which only the page itself has room for. */
  hasDrawing: boolean;
}

const TITLE = /^\s*# [^\n]*\n*/;
const DRAWING = /^```mermaid\n[\s\S]*?^```[^\S\n]*$|^!\[[^\]]*\]\([^)]*\)[^\S\n]*$/gm;
// A drawing's own heading has nothing left to say without it.
const EMPTY = /^(#{1,6}) [^\n]*\n+(?=#{1,6} |$(?![\s\S]))/gm;

const of = (content?: FileContent): TicketPageText | undefined => {
  if (!content || !("text" in content)) return undefined;
  const body = TicketSource.split(content.text).body.replace(TITLE, "").trim();
  if (!body) return undefined;
  const drawn = body.replace(DRAWING, "");
  const hasDrawing = drawn !== body;
  return { hasDrawing, text: hasDrawing ? `${drawn.trim()}\n`.replace(EMPTY, "").trim() : body };
};

export const TicketBody = { of };
