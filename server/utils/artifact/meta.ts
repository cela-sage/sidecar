import { open, readFile } from "node:fs/promises";
import { basename, dirname } from "node:path";
import type { ArtifactFormat, ArtifactKind, ArtifactMeta } from "../../../shared/types/artifact";
import { stemOf } from "../../../lib/file.ts";
import { Stamp } from "../../../lib/artifact/stamp.ts";
import { Sidecar, plansHome } from "../../../lib/sidecar/paths.ts";
import { MD_SEED_START, parseThreads, RV_LAYER_START, RV_SEED, threadsOf } from "../comment/seed.ts";
import { StoredComments } from "../comment/store.ts";
import { Html } from "../html.ts";
import { Markdown } from "../markdown/index.ts";
import { NotebookFormat } from "../notebook/format.ts";

export interface ArtifactFile {
  format: ArtifactFormat;
  name: string;
  slug: string;
}

const COMMENT = /<!--[\s\S]*?-->/g;
const FENCE = /^(```|~~~)[\s\S]*?^\1/gm;
const H1 = /^#[ \t]+(.+?)[ \t#]*$/m;
const HEAD_BYTES = 4000;
// A notebook carries its plots inline, so past this its title is not worth reading the whole file for.
const NOTEBOOK_BYTES = 4 * 1024 * 1024;

// The list route touches every file in the dir, so a partial fd read beats loading each one whole.
const readHead = async (path: string, bytes: number = HEAD_BYTES): Promise<string> => {
  const handle = await open(path, "r");
  try {
    const buf = Buffer.alloc(bytes);
    const { bytesRead } = await handle.read(buf, 0, bytes, 0);
    return buf.subarray(0, bytesRead).toString("utf8");
  } finally {
    await handle.close();
  }
};

interface ParseMetaInput {
  format: ArtifactFormat;
  head: string;
  fallbackSlug: string;
  path: string;
}

const kindOf = (path: string): ArtifactKind => {
  const folder = dirname(path);
  if (folder === Sidecar.artifacts()) return "page";
  return folder === plansHome() ? "plan" : "document";
};

const titleOf = (head: string, format: ArtifactFormat): string => {
  if (format === "html") return Html.titleOf(Html.read(head));
  return H1.exec(head.replace(COMMENT, "").replace(FENCE, ""))?.[1] || "";
};

// A local showpiece owns its own doctype; a published one never does, and a .md is never published. Mirrors readMeta in Mode's lib/artifact/store.ts.
const parseMeta = ({ format, head, fallbackSlug, path }: ParseMetaInput): ArtifactMeta => {
  const fields = Stamp.fields(head);
  const title = fields.title || titleOf(head, format) || (format === "md" ? basename(path, ".md") : "");
  const target = fields.target || (format === "md" || /^\s*<!doctype/i.test(head) ? "s" : "b");
  return {
    slug: fields.slug || fallbackSlug,
    title,
    description: fields.description,
    url: fields.url,
    target,
    ds: fields.ds,
    updated: fields.updated,
    path,
    format,
    kind: kindOf(path),
    task: format === "md" ? Stamp.task(fields) : undefined,
  };
};

export interface DescribeInput {
  file: ArtifactFile;
  path: string;
  text: string;
}

const DESCRIBE: Record<ArtifactFormat, (input: DescribeInput) => ArtifactMeta> = {
  html: ({ file, path, text }) => parseMeta({ format: file.format, head: text, fallbackSlug: file.slug, path }),
  md: ({ file, path, text }) => parseMeta({ format: file.format, head: text, fallbackSlug: file.slug, path }),
  ipynb: ({ file, path, text }) => {
    const notebook = NotebookFormat.parse(text);
    const title = (notebook && NotebookFormat.titleOf(notebook)) || stemOf(path);
    return { format: "ipynb", kind: kindOf(path), path, slug: file.slug, target: "s", title };
  },
  media: ({ file, path }) => ({
    format: "media",
    kind: kindOf(path),
    path,
    slug: file.slug,
    target: "s",
    title: basename(path),
  }),
};

// The review layer sits after the seed and measures ~30 KB, so the window has to clear it.
const TAIL_BYTES = 96 * 1024;
// Inline pack CSS puts <body> at a measured p50 of 33 KB, max 45 KB, well past the meta window.
const BODY_BYTES = 64 * 1024;
const PREVIEW_CHARS = 220;

// The body a browser adds to a page without one stands nowhere in the source, and such a page has no preview.
const previewOf = (head: string): string | undefined => {
  const body = Html.bodyOf(Html.read(head));
  return (body && Html.innerOf(body) && Html.proseOf(body).slice(0, PREVIEW_CHARS)) || undefined;
};

const readTail = async (path: string, size: number): Promise<string> => {
  const length = Math.min(TAIL_BYTES, size);
  const handle = await open(path, "r");
  try {
    const buf = Buffer.alloc(length);
    const { bytesRead } = await handle.read(buf, 0, length, size - length);
    return buf.subarray(0, bytesRead).toString("utf8");
  } finally {
    await handle.close();
  }
};

// Undefined rather than 0 when the window missed the seed: no layer and an unread one differ.
const countThreads = ({
  format,
  tail,
  whole,
}: {
  format: ArtifactFormat;
  tail: string;
  whole: boolean;
}): number | undefined => {
  if (format === "md") {
    if (tail.includes(MD_SEED_START)) return parseThreads(tail, format).length;
    return whole ? 0 : undefined;
  }
  if (!RV_LAYER_START.test(tail)) return undefined;
  return RV_SEED.test(tail) ? parseThreads(tail, format).length : undefined;
};

// Each row costs 160 KB of reads, so a list that has not changed on disk is answered from here.
const listed = new Map<string, { size: number; mtimeMs: number; storedAt?: number; meta: ArtifactMeta }>();

export interface MetaOfInput {
  file: ArtifactFile;
  path: string;
  stats: { size: number; mtimeMs: number };
  stored: boolean;
}

// A stored document's threads change without touching the document, so its store is part of the cache key.
const metaOf = async ({ file, path, stats, stored }: MetaOfInput): Promise<ArtifactMeta> => {
  const storedAt = stored ? StoredComments.at(path) : undefined;
  const hit = listed.get(path);
  if (hit && hit.size === stats.size && hit.mtimeMs === stats.mtimeMs && hit.storedAt === storedAt) return hit.meta;
  const meta = await READ_META[file.format]({ file, path, stats, stored });
  listed.set(path, { size: stats.size, mtimeMs: stats.mtimeMs, storedAt, meta });
  return meta;
};

const pageMeta = async ({ file, path, stats, stored }: MetaOfInput): Promise<ArtifactMeta> => {
  const [head, tail] = await Promise.all([readHead(path, BODY_BYTES), readTail(path, stats.size)]);
  const comments = stored ? StoredComments.read(path, tail) : undefined;
  return {
    ...describe({ file, path, text: head }),
    threadCount: comments
      ? threadsOf(comments.threads).length
      : countThreads({ format: file.format, tail, whole: stats.size <= TAIL_BYTES }),
    preview: previewOf(file.format === "md" ? `<body>${await Markdown.body(head)}` : head),
  };
};

const storedCount = (path: string): number => threadsOf(StoredComments.read(path, "")?.threads).length;

const READ_META: Record<ArtifactFormat, (input: MetaOfInput) => Promise<ArtifactMeta>> = {
  html: pageMeta,
  md: pageMeta,
  ipynb: async ({ file, path, stats }) => {
    const text = stats.size <= NOTEBOOK_BYTES ? await readFile(path, "utf8") : "";
    return { ...DESCRIBE.ipynb({ file, path, text }), threadCount: storedCount(path) };
  },
  media: async ({ file, path }) => ({ ...DESCRIBE.media({ file, path, text: "" }), threadCount: storedCount(path) }),
};

/** From the text alone, without what costs another read: the threads and the preview. */
const describe = ({ file, path, text }: DescribeInput): ArtifactMeta =>
  DESCRIBE[file.format]({ file, path, text: file.format === "ipynb" ? text : text.slice(0, HEAD_BYTES) });

const forget = (path: string): void => void listed.delete(path);

export const ArtifactMetas = { describe, forget, of: metaOf };
