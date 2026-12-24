import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { basename, join, resolve } from "node:path";
import { isInside } from "../../../lib/file.ts";
import { Refusal } from "../../../lib/refusal.ts";
import { Sidecar } from "../../../lib/sidecar/paths.ts";
import type { ArtifactUpload } from "../../../shared/types/artifact.ts";
import type { AttachedFile } from "../../../shared/types/file.ts";
import type { TicketAttachment } from "../../../shared/types/ticket.ts";
import { UploadedFiles } from "../../../shared/utils/attachment/uploaded.ts";

const EXTENSIONS: Record<string, string> = {
  "image/gif": "gif",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};
const LINK = "../uploads/";
const PROMPT = "prompt";
const NAME_MAX = 120;

const maxBytes = 20 * 1024 * 1024;
const MAX_RECEIPT_BYTES = 50 * 1024 * 1024;

const extensionOf = (contentType: string | undefined): string | undefined =>
  EXTENSIONS[(contentType ?? "").split(";")[0]?.trim().toLowerCase() ?? ""];

const { isSafe } = UploadedFiles;

const folderOf = (slug: string): string | undefined => (isSafe(slug) ? join(Sidecar.uploads(), slug) : undefined);

const pathOf = ({ name, slug }: { name: string; slug: string }): string | undefined => {
  const folder = folderOf(slug);
  return folder && isSafe(name) ? join(folder, name) : undefined;
};

const isLink = (src: string): boolean => src.startsWith(LINK);

const pad = (n: number): string => String(n).padStart(2, "0");

const isTaken = (error: unknown): boolean => error instanceof Error && "code" in error && error.code === "EEXIST";

const numbered = (name: string, n: number): string => {
  if (n === 1) return name;
  const dot = name.lastIndexOf(".");
  return dot > 0 ? `${name.slice(0, dot)}-${n}${name.slice(dot)}` : `${name}-${n}`;
};

const claim = async ({ dir, name, bytes }: { dir: string; name: string; bytes: Buffer }): Promise<string> => {
  await mkdir(dir, { recursive: true });
  for (let n = 1; ; n++) {
    const path = join(dir, numbered(name, n));
    try {
      await writeFile(path, bytes, { flag: "wx" });
      return path;
    } catch (error) {
      if (!isTaken(error)) throw error;
    }
  }
};

const safeNameOf = (original: string): string => {
  const plain = (original.split(/[\\/]/).at(-1) ?? "").normalize("NFKD").replace(/[̀-ͯ]/g, "");
  const name = plain
    .replace(/[^A-Za-z0-9._-]+/g, "-")
    .replace(/^[^A-Za-z0-9]+/, "")
    .slice(-NAME_MAX);
  return isSafe(name) ? name : "file";
};

// The link is relative on purpose: it resolves on disk from the artifacts folder and in the browser from /artifact/<slug>.
const save = async ({ bytes, extension, now = new Date(), slug }: Uploads.Save): Promise<ArtifactUpload> => {
  const name = `pasted-${pad(now.getHours())}${pad(now.getMinutes())}.${extension}`;
  const path = await claim({ dir: join(Sidecar.uploads(), slug), name, bytes });
  return { name: basename(path), link: `${LINK}${slug}/${basename(path)}` };
};

const attach = async ({ bytes, name }: Uploads.Attach): Promise<AttachedFile> => {
  const path = await claim({ dir: join(Sidecar.uploads(), PROMPT), name: safeNameOf(name), bytes });
  return { name: basename(path), path };
};

// A receipt file lives under uploads/<slug>/ so it renders inline on the ticket even after scratch files are cleaned up.
const copyTo = async ({ slug, source }: Uploads.Copy): Promise<TicketAttachment> => {
  const folder = folderOf(slug);
  if (!folder) throw new Refusal(`cannot attach files to '${slug}'`, 2);
  const resolved = resolve(source);
  const info = await stat(resolved).catch(() => undefined);
  if (!info?.isFile()) throw new Refusal(`attachment not found: ${source}`, 2);
  if (info.size > MAX_RECEIPT_BYTES) throw new Refusal(`attachment '${basename(resolved)}' exceeds 50 MB`, 2);
  if (isInside(folder, resolved) && isSafe(basename(resolved))) {
    const name = basename(resolved);
    return { name, path: resolved, src: `/uploads/${slug}/${name}`, size: info.size };
  }
  const bytes = await readFile(resolved);
  const path = await claim({ dir: folder, name: safeNameOf(basename(resolved)), bytes });
  const name = basename(path);
  return { name, path, src: `/uploads/${slug}/${name}`, size: info.size };
};

export const Uploads = { attach, copyTo, extensionOf, folderOf, isLink, isSafe, maxBytes, pathOf, safeNameOf, save };

export namespace Uploads {
  export interface Save {
    bytes: Buffer;
    extension: string;
    now?: Date;
    slug: string;
  }

  export interface Attach {
    bytes: Buffer;
    name: string;
  }

  export interface Copy {
    slug: string;
    source: string;
  }
}
