import { execFile } from "node:child_process";
import { join } from "node:path";
import { promisify } from "node:util";
import z from "zod";
import type {
  ConversationVersions,
  DiffGap,
  DiffTarget,
  FileDiff,
  FilePair,
  RestoreResult,
  VersionContent,
  VersionPair,
} from "../../../shared/types/version.ts";
import { Lines } from "../../../shared/utils/lines.ts";
import { Json } from "../../../lib/json.ts";
import { Sidecar } from "../../../lib/sidecar/paths.ts";

const run = promisify(execFile);
const BUDGET_MS = 120_000;

const Gap = z.enum([
  "unknown-baseline",
  "missing-content",
  "unresolved-target",
  "store-failed",
  "skipped",
]) satisfies z.ZodType<DiffGap>;
const Target = z.union([z.number(), z.literal("head"), z.literal("next")]) satisfies z.ZodType<DiffTarget>;
const Span = { path: z.string(), from: z.number(), to: Target };
const Missed = z.looseObject({ ...Span, computed: z.literal(false), reason: Gap });
const Version = z.looseObject({
  path: z.string(),
  turn: z.number(),
  at: z.number(),
  by: z.string(),
  sha: z.string(),
  bytes: z.number(),
  added: z.number(),
  removed: z.number(),
  created: z.boolean().optional(),
  deleted: z.boolean().optional(),
});
const Listed = z.looseObject({
  key: z.string(),
  turns: z.number(),
  bytes: z.number(),
  capped: z.boolean().optional(),
  files: z.array(
    z.looseObject({
      path: z.string(),
      baseline: z.enum(["absent", "exact", "reconstructed", "unknown"]),
      versions: z.array(Version),
      skipped: z.string().optional(),
    }),
  ),
}) satisfies z.ZodType<ConversationVersions>;
const Content = z.union([
  z.looseObject({ path: z.string(), turn: z.number(), found: z.literal(true), content: z.string() }),
  z.looseObject({ path: z.string(), turn: z.number(), found: z.literal(false), reason: Gap }),
]) satisfies z.ZodType<VersionContent>;
const Diffed = z.union([
  z.looseObject({ ...Span, computed: z.literal(true), patch: z.string(), added: z.number(), removed: z.number() }),
  Missed,
]) satisfies z.ZodType<FileDiff>;
const Paired = z.union([
  z.looseObject({ ...Span, computed: z.literal(true), original: z.string(), current: z.string() }),
  Missed,
]) satisfies z.ZodType<FilePair>;
const Restored = z.looseObject({
  path: z.string(),
  turn: z.number(),
  restored: z.boolean(),
  forceable: z.boolean(),
  reason: z.string().optional(),
  was: z.number().optional(),
}) satisfies z.ZodType<RestoreResult>;

// Nitro never opens the store: two sessions and a browser writing one git index is what this avoids.
const call = async <S extends z.ZodType>(schema: S, args: string[]): Promise<z.output<S> | undefined> => {
  try {
    const { stdout } = await run(
      process.execPath,
      ["--experimental-strip-types", join(Sidecar.root(), "server", "scripts", "version-writer.ts"), ...args],
      {
        encoding: "utf8",
        maxBuffer: 256 * 1024 * 1024,
        timeout: BUDGET_MS,
      },
    );
    return Json.parse(schema, stdout);
  } catch {
    return undefined;
  }
};

const Turn = z.coerce.number().catch(0);

export const VersionAt = z.object({ path: z.string().min(1), turn: Turn });

/** What a page asks of one file between two turns, where `to` can also be the file on disk or the next turn. */
export const VersionRange = z.object({
  path: z.string().min(1),
  from: Turn,
  to: z.union([z.literal(["head", "next"]), Turn]),
});

export const Versions = {
  async list({ key, path }: Versions.Query): Promise<ConversationVersions> {
    const found = await call(Listed, ["list", key, ...(path ? ["--path", path] : [])]);
    return found || { key, turns: 0, bytes: 0, files: [] };
  },

  async content({ key, path, turn }: Versions.At): Promise<VersionContent> {
    const got = await call(Content, ["show", key, "--path", path, "--turn", String(turn)]);
    return got || { path, turn, found: false, reason: "store-failed" };
  },

  async diff({ key, path, from, to }: Versions.Range): Promise<FileDiff> {
    const found = await call(Diffed, ["diff", key, "--path", path, "--from", String(from), "--to", String(to)]);
    return found || { path, from, to, computed: false, reason: "store-failed" };
  },

  async pair({ key, path, from, to }: Versions.Range): Promise<VersionPair> {
    const found = await call(Paired, ["pair", key, "--path", path, "--from", String(from), "--to", String(to)]);
    if (!found) return { path, from, to, computed: false, reason: "store-failed" };
    if (!found.computed) return found;
    const original = Lines.split(found.original);
    const current = Lines.split(found.current);
    const changes = Lines.changes(original, current);
    let added = 0;
    let removed = 0;
    for (const change of changes) {
      added += change.newEnd - change.newStart;
      removed += change.oldEnd - change.oldStart;
    }
    return { path, from, to, computed: true, file: { path, original, current, changes }, added, removed };
  },

  async restore({ key, path, turn, force }: Versions.At): Promise<RestoreResult> {
    const found = await call(Restored, [
      "restore",
      key,
      "--path",
      path,
      "--turn",
      String(turn),
      ...(force ? ["--force"] : []),
    ]);
    return found || { path, turn, restored: false, forceable: false, reason: "the version store could not be reached" };
  },
};

export namespace Versions {
  export interface Query {
    key: string;
    path?: string;
  }

  export interface At {
    key: string;
    path: string;
    turn: number;
    force?: boolean;
  }

  export interface Range {
    key: string;
    path: string;
    from: number;
    to: DiffTarget;
  }
}
