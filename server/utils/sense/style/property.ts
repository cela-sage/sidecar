import {
  getCSSLanguageService,
  getLESSLanguageService,
  getSCSSLanguageService,
  type LanguageService,
} from "vscode-css-languageservice";
import { TextDocument } from "vscode-languageserver-textdocument";
import type { CodeMistake, CodeName } from "../../../../shared/types/code.ts";
import type { SenseSpot } from "../file.ts";
import type { StyleBlock, StyleLanguage } from "./block.ts";

const PLAIN = { clientCapabilities: { textDocument: { hover: { contentFormat: ["plaintext" as const] } } } };
const ERROR = 1;

const SERVICES: Record<StyleLanguage, LanguageService> = {
  css: getCSSLanguageService(PLAIN),
  less: getLESSLanguageService(PLAIN),
  scss: getSCSSLanguageService(PLAIN),
};

const documentOf = ({ language, text }: StyleBlock): TextDocument =>
  TextDocument.create("sense:/style", language, 1, text);

/** What a property does. */
const name = (block: StyleBlock, { line, name: property, row, start }: SenseSpot): CodeName | undefined => {
  if (!/^\s*:/.test(row.slice(start - 1 + property.length))) return undefined;
  const document = documentOf(block);
  const service = SERVICES[block.language];
  const at = { character: start - 1, line: line - 1 };
  const said = service.doHover(document, at, service.parseStylesheet(document))?.contents;
  const value = typeof said === "object" && "kind" in said ? said.value : "";
  const [words = ""] = value.split("\n");
  return words ? { code: property, language: "css", words: words.charAt(0).toUpperCase() + words.slice(1) } : undefined;
};

const mistakes = (block: StyleBlock): CodeMistake[] => {
  const document = documentOf(block);
  const service = SERVICES[block.language];
  return service
    .doValidation(document, service.parseStylesheet(document))
    .filter(({ severity }) => severity === ERROR)
    .map(({ message, range: { end, start } }) => ({
      column: start.character + 1,
      line: start.line + 1,
      toColumn: end.character + 1,
      toLine: end.line + 1,
      words: message,
    }));
};

export const StyleProperties = { mistakes, name };
