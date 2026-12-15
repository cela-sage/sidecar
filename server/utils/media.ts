import { createReadStream, statSync } from "node:fs";
import { basename } from "node:path";
import type { H3Event } from "h3";
import mime from "mime";
import { readTextSafe } from "../../lib/files.ts";
import { FileKind } from "../../shared/utils/file-kind.ts";
import { FramedPage } from "./framed-page.ts";
import { Markdown } from "./markdown/index.ts";
import { NotebookFormat } from "./notebooks/format.ts";
import { NotebookPage } from "./notebooks/page.ts";

interface Span {
  start: number;
  end: number;
}

// One span is all a media element asks for, so a multi-range header is served whole; range-parser ships no types.
const spanOf = (header: string | undefined, size: number): Span | undefined => {
  const [unit, spec = ""] = (header ?? "").split("=");
  if (unit !== "bytes" || spec.includes(",")) return undefined;
  const [from = "", to = ""] = spec.split("-");
  if (!from && !to) return undefined;
  const start = from ? Number(from) : Math.max(0, size - Number(to));
  const end = from && to ? Math.min(Number(to), size - 1) : size - 1;
  return Number.isInteger(start) && Number.isInteger(end) && start <= end ? { start, end } : undefined;
};

const typeOf = (name: string): string => {
  const type = mime.getType(name) ?? "application/octet-stream";
  return type.startsWith("text/") || type.endsWith("+xml") ? `${type}; charset=utf-8` : type;
};

// A preview in Files has nothing listening for a run, so a notebook draws there without its run buttons.
const pageOf = async ({ file, name }: Pick<Media.Send, "file" | "name">): Promise<string> => {
  const text = readTextSafe(file) ?? "";
  const title = basename(name);
  if (FileKind.of(name) !== "notebook") return Markdown.page({ markdown: text, title });
  const notebook = NotebookFormat.parse(text);
  if (!notebook)
    throw createError({ statusCode: 422, statusMessage: `${title} is not a notebook the sidecar can read` });
  return NotebookPage.page({ notebook, runnable: false, title });
};

// A turn rewrites the file in place, so a cached copy would show the version before it.
const send = async (event: H3Event, { file, name, asPage }: Media.Send): Promise<unknown> => {
  setResponseHeader(event, "cache-control", "no-store");
  if (asPage) {
    setResponseHeader(event, "content-type", "text/html; charset=utf-8");
    return FramedPage.page(event, await pageOf({ file, name }));
  }
  if (FramedPage.isAsked(event) && FileKind.of(name) === "page") {
    setResponseHeader(event, "content-type", "text/html; charset=utf-8");
    return FramedPage.page(event, readTextSafe(file) ?? "");
  }
  if (FileKind.of(name) === "page") FramedPage.guard(event);
  const { size } = statSync(file);
  const span = spanOf(getRequestHeader(event, "range"), size);
  setResponseHeaders(event, { "accept-ranges": "bytes", "content-type": typeOf(name) });
  if (!span) {
    setResponseHeader(event, "content-length", size);
    return sendStream(event, createReadStream(file));
  }
  setResponseStatus(event, 206);
  setResponseHeaders(event, {
    "content-length": span.end - span.start + 1,
    "content-range": `bytes ${span.start}-${span.end}/${size}`,
  });
  return sendStream(event, createReadStream(file, span));
};

export const Media = { send };

export namespace Media {
  // `file` is what is read and `name` what it is, since a review original sits in a blob with no extension.
  export interface Send {
    file: string;
    name: string;
    asPage?: boolean;
  }
}
