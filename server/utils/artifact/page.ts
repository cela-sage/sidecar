import { createHash } from "node:crypto";
import { readFile, stat, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { orderBy } from "es-toolkit";
import type { ArtifactDetail, ArtifactFormat, ArtifactMeta } from "../../../shared/types/artifact";
import { FileKind } from "../../../shared/utils/file.ts";
import { isFileAsync } from "../../../lib/file.ts";
import { Sidecar } from "../../../lib/sidecar/paths.ts";
import { isStoredDocument, MD_SEED } from "../../../lib/comment.ts";
import { StoredComments } from "../comment/store.ts";
import { Tracked } from "../tracked.ts";
import { listRecords, readRecord, recordPath, type WebRecord } from "../web/records.ts";
import { Documents } from "./list.ts";
import { ArtifactMetas, type ArtifactFile } from "./meta.ts";
import { parseThreads, RV_SEED, threadsOf } from "../comment/seed.ts";
import { Watched, type FolderEntry } from "../file/watch.ts";

const RV_LAYER = /<!-- rv:start -->[\s\S]*?<!-- rv:end -->\n?/;
// Slug becomes a filename on disk; reject anything that could climb out of the artifacts dir.
const SAFE_SLUG = /^[a-zA-Z0-9._-]+$/;
// A pre-build source, never an artifact. One constant, so listing and direct access cannot diverge.
const SRC_SUFFIX = ".src.html";
// Precedence on a slug clash: a page beside a same-named .md is the artifact, and the .md its brief.
const FORMATS: ArtifactFormat[] = ["html", "ipynb", "md"];
const FORMAT_OF: Partial<Record<FileKind, ArtifactFormat>> = { markdown: "md", notebook: "ipynb", page: "html" };

const formatOf = (path: string): ArtifactFormat => {
  const kind = FileKind.of(path);
  return (kind && FORMAT_OF[kind]) || "media";
};

const fileOf = (name: string): ArtifactFile | undefined => {
  if (name.endsWith(SRC_SUFFIX)) return undefined;
  const format = FORMATS.find((one) => name.endsWith(`.${one}`));
  return format ? { format, name, slug: name.slice(0, -format.length - 1) } : undefined;
};

interface Source {
  file: ArtifactFile;
  path: string;
  stats: FolderEntry;
}

const folderSources = async (dir: string): Promise<Source[]> => {
  const best = new Map<string, Source>();
  for (const [name, stats] of await Watched.entries(dir)) {
    const file = fileOf(name);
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
  const meta = await ArtifactMetas.of({ file, path, stats, stored: isStoredDocument(path, dir) });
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
  return orderBy(rows, ["mtime"], ["desc"]).map(({ meta }) => meta);
};

const artifactFile = async (slug: string): Promise<(ArtifactFile & { path: string }) | undefined> => {
  if (!SAFE_SLUG.test(slug)) return undefined;
  const dir = Sidecar.artifacts();
  for (const format of FORMATS) {
    const file = fileOf(`${slug}.${format}`);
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
  const meta = ArtifactMetas.describe({ file: { ...file, slug }, path: file.path, text });
  return { ...meta, kind: Tracked.paths().has(slug) ? "file" : meta.kind, text };
};

export const describeDraft = ({ path, slug, text }: { path: string; slug: string; text: string }): ArtifactMeta => {
  return ArtifactMetas.describe({ file: { format: "md", name: basename(path), slug }, path, text });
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
  ArtifactMetas.forget(path);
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
