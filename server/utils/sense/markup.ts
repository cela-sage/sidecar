import { fileURLToPath, pathToFileURL } from "node:url";
import { getLanguageService } from "vscode-html-languageservice";
import { TextDocument } from "vscode-languageserver-textdocument";
import { isFile } from "../../../lib/file.ts";
import type { CodeName, CodeSpot } from "../../../shared/types/code.ts";
import type { SenseFile, SenseSpot } from "./file.ts";
import type { SenseReader } from "./reader.ts";

const LINK = /\[([^\]]+)\]\([^)]+\)/g;

const service = getLanguageService({
  clientCapabilities: { textDocument: { hover: { contentFormat: ["plaintext"] } } },
});

const documentOf = ({ path, text }: SenseFile): TextDocument =>
  TextDocument.create(pathToFileURL(path).href, "html", 1, text);

/** What a tag or an attribute does. */
const name = (file: SenseFile, { line, name: named, row, start }: SenseSpot): Promise<CodeName | undefined> => {
  const document = documentOf(file);
  const at = { character: start - 1, line: line - 1 };
  const said = service.doHover(document, at, service.parseHTMLDocument(document))?.contents;
  const value = typeof said === "object" && "kind" in said ? said.value : "";
  const [words] = value.replace(LINK, "$1").split("\n");
  const isTag = /<\/?$/.test(row.slice(0, start - 1));
  return Promise.resolve(words ? { code: isTag ? `<${named}>` : named, language: "html", words } : undefined);
};

/** The file that a link, a script or a picture names. */
const sources = (file: SenseFile, { column, line }: SenseSpot): Promise<CodeSpot[]> => {
  const document = documentOf(file);
  const at = document.offsetAt({ character: column - 1, line: line - 1 });
  const links = service.findDocumentLinks(document, {
    resolveReference: (ref, base) => (URL.canParse(ref, base) ? new URL(ref, base).href : undefined),
  });
  const [link] = links.filter(
    ({ range }) => document.offsetAt(range.start) <= at && at <= document.offsetAt(range.end),
  );
  const path = link?.target?.startsWith("file:") ? fileURLToPath(link.target) : undefined;
  return Promise.resolve(isFile(path) && path ? [{ column: 1, line: 1, path }] : []);
};

/** The tags, attributes and links of a page. */
export const Markup: SenseReader = {
  mistakes: () => Promise.resolve([]),
  name,
  sources,
  uses: () => Promise.resolve([]),
};
