import { join } from "node:path";
import type { GitDiff, GitFilePick, GitScope } from "../../../../shared/types/git/change.ts";
import { Lines } from "../../../../shared/utils/lines.ts";
import { hashOf } from "../../file/touched.ts";
import { Stage } from "./stage.ts";
import { Texts, type GitContent } from "../texts.ts";

export interface GitDiffOptions {
  root: string;
  scope: GitScope;
  path: string;
  from?: string;
  rev?: string;
  to?: string;
  restoreCommand?: string;
}

type Side = { spec: string } | "disk" | "none";

const SIDES: Record<GitScope, (options: GitDiffOptions) => { before: Side; after: Side }> = {
  against: ({ from, path, rev, to }) => ({
    after: { spec: `${to ?? "HEAD"}:${path}` },
    before: { spec: `${rev ?? "HEAD"}:${from ?? path}` },
  }),
  work: ({ from, path }) => ({ after: "disk", before: { spec: `HEAD:${from ?? path}` } }),
};

export interface DiffContentOptions {
  root: string;
  path: string;
  side: Side;
}

const contentOf = ({ root, path, side }: DiffContentOptions): Promise<GitContent | undefined> => {
  if (side === "none") return Promise.resolve(undefined);
  return side === "disk" ? Texts.onDisk(root, path) : Texts.atSpec(root, side.spec);
};

const withRestore = (diff: GitDiff, restoreCommand?: string): GitDiff => ({ ...diff, restoreCommand });

const of = async (options: GitDiffOptions): Promise<GitDiff> => {
  const MAX_BYTES = 4 * 1024 * 1024;
  const { path, restoreCommand, root, scope } = options;
  const { after, before } = SIDES[scope](options);
  const [was, now] = await Promise.all([
    contentOf({ root, path, side: before }),
    contentOf({ root, path, side: after }),
  ]);
  const texts = [was?.text ?? "", now?.text ?? ""];
  if (texts.some((one) => one.includes("\0"))) return withRestore({ reason: "binary" }, restoreCommand);
  if (texts.some((one) => one.length > MAX_BYTES)) return withRestore({ reason: "too-large" }, restoreCommand);
  const original = Lines.split(was?.text ?? "");
  const current = Lines.split(now?.text ?? "");
  const changes = Lines.changes(original, current);
  const pick: GitFilePick | undefined =
    scope === "work" ? await Stage.pickOf({ changes, now, path, root, was }) : undefined;
  return withRestore(
    {
      file: {
        changes,
        current,
        original,
        path: join(root, path),
        ...(now && scope === "work" ? { ending: Lines.endingOf(now.text), hash: hashOf(now.text) } : {}),
        ...(was ? {} : { isNew: true as const }),
        ...(now ? {} : { isDeleted: true as const }),
      },
      pick,
    },
    restoreCommand,
  );
};

export const Diffs = { of };
