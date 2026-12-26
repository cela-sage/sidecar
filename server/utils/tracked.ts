import { realpathSync } from "node:fs";
import { dirname } from "node:path";
import z from "zod";
import { FileKind } from "../../shared/utils/file.ts";
import { stemOf } from "../../lib/file.ts";
import { ArtifactLists } from "../../lib/artifact/list.ts";
import { Sidecar, plansHome } from "../../lib/sidecar/paths.ts";
import { documentSlug } from "../../lib/comment.ts";
import { Documents } from "../db/documents.ts";

const KIND = "tracked";
const Path = z.string();

// The path is real, so a folder reached through a symlink must be compared real too.
const isIn = (path: string, folder: string): boolean => {
  try {
    return dirname(path) === realpathSync(folder);
  } catch {
    return false;
  }
};

const isPage = (path: string): boolean => isIn(path, Sidecar.artifacts()) && /\.(html|ipynb|md)$/i.test(path);

// A local file a link opened, kept by its document slug so Sidecar serves only paths someone chose to open.
export const Tracked = {
  KIND,

  // A page or plan already has its entry, so only a file from anywhere else is tracked under a slug of its own.
  enter(path: string, key?: string): string {
    if (isPage(path)) {
      const slug = stemOf(path);
      if (key) ArtifactLists.record(slug, key);
      return slug;
    }
    if (isIn(path, plansHome())) {
      if (key) ArtifactLists.record(path, key);
      return documentSlug(path);
    }
    const slug = Tracked.track(path);
    if (key) ArtifactLists.record(slug, key);
    return slug;
  },

  isPage,

  // An entry is what /artifact serves to any page on Sidecar's origin, so a file Sidecar keeps for itself never becomes one.
  isTrackable: (path: string): boolean => !!FileKind.of(path) && !Sidecar.isPrivate(path),

  paths(): Map<string, string> {
    return new Map(Documents.all(KIND, Path).map(({ key, value }) => [key, value]));
  },

  track(path: string): string {
    const slug = documentSlug(path);
    if (Documents.get({ kind: KIND, key: slug, schema: Path }) !== path)
      Documents.put({ kind: KIND, key: slug, value: path });
    return slug;
  },

  untrack(slug: string): string | undefined {
    const path = Documents.get({ kind: KIND, key: slug, schema: Path });
    if (path) Documents.drop(KIND, slug);
    return path;
  },
};
