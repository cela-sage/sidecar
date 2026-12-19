import { createHash } from "node:crypto";
import { open, readFile, stat, writeFile } from "node:fs/promises";
import { basename, dirname, extname, join } from "node:path";
import type { ArtifactDetail, ArtifactFormat, ArtifactKind, ArtifactMeta } from "../../../shared/types/artifact";
import { FileKind } from "../../../shared/utils/file.ts";
import { isFileAsync } from "../../../lib/file.ts";
import { Sidecar, plansHome } from "../../../lib/sidecar/paths.ts";
import { isStoredDocument, MD_SEED } from "../../../lib/comment.ts";
import { StoredComments } from "../comment/store.ts";
import { Stamp } from "../../../lib/artifact/stamp.ts";
import { Tracked } from "../tracked.ts";
import { listRecords, readRecord, recordPath, type WebRecord } from "../web/records.ts";
import { Markdown } from "../markdown/index.ts";
import { NotebookFormat } from "../notebook/format.ts";
import { Documents } from "./list.ts";
import { MD_SEED_START, parseThreads, RV_SEED, threadsOf } from "../comment/seed.ts";
import { Watched, type FolderEntry } from "../file/watch.ts";
import { Json } from "../../../lib/json.ts";
import { CanvasIndex } from "../../../shared/types/canvas.ts";
import { SidecarConfig } from "../../../lib/config.ts";

const TITLE_TAG = /<title>([\s\S]*?)<\/title>/i;
const COMMENT = /<!--[\s\S]*?-->/g;
const FENCE = /^(```|~~~)[\s\S]*?^\1/gm;
const H1 = /^#[ \t]+(.+?)[ \t#]*$/m;
const RV_LAYER = /<!-- rv:start -->[\s\S]*?<!-- rv:end -->\n?/;
export const RV_LAYER_START = /<!-- rv:start -->/;
const HEAD_BYTES = 4000;
// Slug becomes a filename on disk; reject anything that could climb out of the artifacts dir.
const SAFE_SLUG = /^[a-zA-Z0-9._-]+$/;
// A pre-build source, never an artifact. One constant, so listing and direct access cannot diverge.
const SRC_SUFFIX = ".src.html";
// Precedence on a slug clash: a page beside a same-named .md is the artifact, and the .md its brief.
const FORMATS: ArtifactFormat[] = ["html", "canvas", "ipynb", "md"];

// A canvas is still in the making, so only dev mode lists or serves one.
const shownFormats = (): ArtifactFormat[] =>
  SidecarConfig.isDev() ? FORMATS : FORMATS.filter((one) => one !== "canvas");
const FORMAT_OF: Partial<Record<FileKind, ArtifactFormat>> = { markdown: "md", notebook: "ipynb", page: "html" };
// A notebook carries its plots inline, so past this its title is not worth reading the whole file for.
const NOTEBOOK_BYTES = 4 * 1024 * 1024;

const formatOf = (path: string): ArtifactFormat => {
  const kind = FileKind.of(path);
  return (kind && FORMAT_OF[kind]) || "media";
};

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
  if (format === "html") return TITLE_TAG.exec(head)?.[1]?.trim() || "";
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

interface DescribeInput {
  file: ArtifactFile;
  path: string;
  text: string;
}

const DESCRIBE: Record<ArtifactFormat, (input: DescribeInput) => ArtifactMeta> = {
  html: ({ file, path, text }) => parseMeta({ format: file.format, head: text, fallbackSlug: file.slug, path }),
  md: ({ file, path, text }) => parseMeta({ format: file.format, head: text, fallbackSlug: file.slug, path }),
  ipynb: ({ file, path, text }) => {
    const notebook = NotebookFormat.parse(text);
    const title = (notebook && NotebookFormat.titleOf(notebook)) || basename(path, extname(path));
    return { format: "ipynb", kind: kindOf(path), path, slug: file.slug, target: "s", title };
  },
  canvas: ({ file, path, text }) => {
    const title = Json.parse(CanvasIndex, text)?.title || file.slug;
    return { format: "canvas", kind: kindOf(path), path, slug: file.slug, target: "s", title };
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
const BODY_TAG = /<body[^>]*>/i;
const NOT_PROSE = /<(script|style|svg|template)[\s\S]*?<\/\1>/gi;
const TAGS = /<[^>]+>/g;
export const ENTITY: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  "#39": "'",
  nbsp: " ",
  middot: "·",
  hellip: "…",
};

const previewOf = (head: string): string | undefined => {
  const at = BODY_TAG.exec(head);
  if (!at) return undefined;
  const text = head
    .slice(at.index + at[0].length)
    .replace(NOT_PROSE, " ")
    .replace(TAGS, " ")
    .replace(/&([a-z#0-9]+);/gi, (whole, name: string) => ENTITY[name.toLowerCase()] ?? whole)
    .replace(/\s+/g, " ")
    .trim();
  return text ? text.slice(0, PREVIEW_CHARS) : undefined;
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

interface ArtifactFile {
  format: ArtifactFormat;
  name: string;
  slug: string;
}

const fileOf = (name: string, shown: readonly ArtifactFormat[]): ArtifactFile | undefined => {
  if (name.endsWith(SRC_SUFFIX)) return undefined;
  const format = shown.find((one) => name.endsWith(`.${one}`));
  return format ? { format, name, slug: name.slice(0, -format.length - 1) } : undefined;
};

interface Source {
  file: ArtifactFile;
  path: string;
  stats: FolderEntry;
}

const folderSources = async (dir: string): Promise<Source[]> => {
  const best = new Map<string, Source>();
  const shown = shownFormats();
  for (const [name, stats] of await Watched.entries(dir)) {
    const file = fileOf(name, shown);
    const held = file && best.get(file.slug);
    if (file && (!held || FORMATS.indexOf(file.format) < FORMATS.indexOf(held.file.format)))
      best.set(file.slug, { file, path: join(dir, name), stats });
  }
  return [...best.values()].sort((a, b) => a.file.name.localeCompare(b.file.name));
};

const outsideSources = async (): Promise<Source[]> => {
  const outside = [...outsidePaths()].map(([slug, path]) => ({ file: documentFile({ path, slug }), path }));
  const found = await Promise.all(outside.map(({ path }) => stat(path).catch(() => undefined)));
  return outside.flatMap((one, i) => {
    const stats = found[i];
    return stats ? [{ ...one, stats }] : [];
  });
};

// Each row costs 160 KB of reads, so a list that has not changed on disk is answered from here.
const listed = new Map<string, { size: number; mtimeMs: number; storedAt?: number; meta: ArtifactMeta }>();

interface MetaOfInput {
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
    ...DESCRIBE[file.format]({ file, path, text: head.slice(0, HEAD_BYTES) }),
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
  canvas: async ({ file, path }) => DESCRIBE.canvas({ file, path, text: await readFile(path, "utf8") }),
  media: async ({ file, path }) => ({ ...DESCRIBE.media({ file, path, text: "" }), threadCount: storedCount(path) }),
};

const webMeta = (record: WebRecord): ArtifactMeta => {
  return {
    format: "html",
    kind: "web",
    path: recordPath(record.slug),
    slug: record.slug,
    target: "s",
    threadCount: threadsOf(record.threads).length,
    title: record.title || new URL(record.url).host,
    updated: record.updated,
    url: record.url,
  };
};

// A file a link opened is listed as a file even when a conversation also wrote it.
const outsidePaths = (): Map<string, string> => {
  return new Map([...Documents.paths(), ...Tracked.paths()].filter(([, path]) => Tracked.isTrackable(path)));
};

interface ListedRow {
  meta: ArtifactMeta;
  mtime: number;
}

interface RowOfInput extends Source {
  dir: string;
  tracked: Map<string, string>;
}

const rowOf = async ({ dir, file, path, stats, tracked }: RowOfInput): Promise<ListedRow> => {
  const meta = await metaOf({ file, path, stats, stored: isStoredDocument(path, dir) });
  return { meta: tracked.has(meta.slug) ? { ...meta, kind: "file" } : meta, mtime: stats.mtimeMs };
};

// A file that vanished or went unreadable between the folder's listing and the read drops out rather than failing the whole list.
export const listArtifacts = async (): Promise<ArtifactMeta[]> => {
  const dir = Sidecar.artifacts();
  const tracked = Tracked.paths();
  const sources = [...(await folderSources(dir)), ...(await outsideSources())];
  const rows = listRecords().map((record) => ({ meta: webMeta(record), mtime: Date.parse(record.updated) || 0 }));
  for (const source of sources) {
    const row = await rowOf({ dir, tracked, ...source }).catch(() => undefined);
    if (row) rows.push(row);
  }
  return rows.sort((a, b) => b.mtime - a.mtime).map((r) => r.meta);
};

const artifactFile = async (slug: string): Promise<(ArtifactFile & { path: string }) | undefined> => {
  if (!SAFE_SLUG.test(slug)) return undefined;
  const dir = Sidecar.artifacts();
  const shown = shownFormats();
  for (const format of shown) {
    const file = fileOf(`${slug}.${format}`, shown);
    const path = file ? join(dir, file.name) : undefined;
    if (file && path && (await isFileAsync(path))) return { ...file, path };
  }
  const recorded = outsidePaths().get(slug);
  return recorded && (await isFileAsync(recorded))
    ? { ...documentFile({ path: recorded, slug }), path: recorded }
    : undefined;
};

export const artifactMeta = async (slug: string): Promise<ArtifactMeta | undefined> => {
  const file = await artifactFile(slug);
  if (!file) return undefined;
  const stats = await stat(file.path);
  const row = await rowOf({ dir: Sidecar.artifacts(), file, path: file.path, stats, tracked: Tracked.paths() });
  return row.meta;
};

const documentFile = ({ path, slug }: { path: string; slug: string }): ArtifactFile => {
  return { format: formatOf(path), name: basename(path), slug };
};

const readWhole = async (path: string): Promise<string | undefined> => {
  try {
    return await readFile(path, "utf8");
  } catch {
    return undefined;
  }
};

export interface ArtifactSource extends ArtifactMeta {
  text: string;
}

export const readArtifact = async (slug: string): Promise<ArtifactSource | undefined> => {
  const record = readRecord(slug);
  if (record) return { ...webMeta(record), text: "" };
  const file = await artifactFile(slug);
  if (!file) return undefined;
  const text = file.format === "media" ? "" : ((await readWhole(file.path)) ?? "");
  if (!text && file.format !== "media") return undefined;
  const head = file.format === "ipynb" || file.format === "canvas" ? text : text.slice(0, HEAD_BYTES);
  const meta = DESCRIBE[file.format]({ file: { ...file, slug }, path: file.path, text: head });
  return { ...meta, kind: Tracked.paths().has(slug) ? "file" : meta.kind, text };
};

export const describeDraft = ({ path, slug, text }: { path: string; slug: string; text: string }): ArtifactMeta => {
  return DESCRIBE.md({ file: { format: "md", name: basename(path), slug }, path, text: text.slice(0, HEAD_BYTES) });
};

/** Sidecar draws the notes in its own gutter, so the page's own comment surface would be a second one. */
export const stripReviewLayer = (html: string): string => {
  return html.replace(RV_LAYER, "");
};

export const getArtifact = async (slug: string): Promise<ArtifactDetail | undefined> => {
  const source = await readArtifact(slug);
  if (!source) return undefined;
  const { text, ...meta } = source;
  if (meta.kind === "web") {
    const record = readRecord(slug);
    return { ...meta, threads: threadsOf(record?.threads), trail: record?.trail };
  }
  if (isStoredArtifact(meta.path))
    return { ...meta, threads: threadsOf(StoredComments.read(meta.path, text)?.threads) };
  return { ...meta, threads: parseThreads(text, meta.format) };
};

export const writeArtifact = async ({ path, text }: { path: string; text: string }): Promise<void> => {
  await writeFile(path, text, "utf8");
  listed.delete(path);
  Watched.wrote(path);
  Watched.own(path, await Watched.signatureOf(path));
};

// A comment rewrites the seed inside a page or a .md, so what a reader shows is told apart from the threads stored in it.
export const contentSignature = async ({ format, path }: Pick<ArtifactMeta, "format" | "path">): Promise<string> => {
  if (format !== "html" && format !== "md") return Watched.signatureOf(path);
  const text = await readFile(path, "utf8");
  const shown = format === "md" ? text.replace(MD_SEED, "") : text.replace(RV_LAYER, "").replace(RV_SEED, "");
  return createHash("sha1").update(shown).digest("hex");
};

export const isStoredArtifact = (path: string): boolean => {
  return isStoredDocument(path, Sidecar.artifacts());
};
