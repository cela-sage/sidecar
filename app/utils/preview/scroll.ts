import { FileKind } from "~~/shared/utils/file";

export interface PreviewScroll {
  x: number;
  y: number;
}

export interface PreviewSrcOptions {
  conversation: string;
  path: string;
  version?: string;
  isOriginal?: boolean;
  isSource?: boolean;
}

const TEXT = new Set(["htm", "html", "markdown", "md", "svg"]);
const ZOOMABLE = new Set<FileKind>(["image", "markdown", "page", "video"]);

const isText = (path: string): boolean => {
  return TEXT.has(FileKind.extensionOf(path));
};

// A PDF and an audio file come with their own controls.
const isZoomable = (kind: FileKind): boolean => {
  return ZOOMABLE.has(kind);
};

// Each segment encoded on its own, so the route keeps the file's folder and a page's relative assets resolve beside it.
const srcOf = ({ conversation, path, version, isOriginal = false, isSource = false }: PreviewSrcOptions): string => {
  const route = isOriginal ? "review/original" : "files/raw";
  const query = new URLSearchParams();
  if (FileKind.of(path) === "markdown" && !isSource) query.set("as", "page");
  if (version) query.set("v", version);
  return `/api/sessions/${encodeURIComponent(conversation)}/${route}${path.split("/").map(encodeURIComponent).join("/")}?${query}`;
};

export const Preview = { isText, isZoomable, kindOf: FileKind.of, srcOf };
