import { readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import type { GitDiff, GitScope } from "../../../shared/types/git.ts";
import { Lines } from "../../../shared/utils/lines.ts";
import { Exec } from "./exec.ts";

export interface GitDiffOptions {
  root: string;
  scope: GitScope;
  path: string;
  from?: string;
  rev?: string;
}

type Side = { spec: string } | "disk" | "none";

interface Content {
  text: string;
}

const SIDES: Record<GitScope, (options: GitDiffOptions) => { before: Side; after: Side }> = {
  against: ({ from, path, rev }) => ({
    after: { spec: `HEAD:${path}` },
    before: { spec: `${rev ?? "HEAD"}:${from ?? path}` },
  }),
  staged: ({ from, path }) => ({ after: { spec: `:${path}` }, before: { spec: `HEAD:${from ?? path}` } }),
  unstaged: ({ path }) => ({ after: "disk", before: { spec: `:${path}` } }),
  untracked: () => ({ after: "disk", before: "none" }),
};

const contentOf = async ({
  root,
  path,
  side,
}: {
  root: string;
  path: string;
  side: Side;
}): Promise<Content | undefined> => {
  if (side === "none") return undefined;
  if (side === "disk") {
    const file = join(root, path);
    const isFile = await stat(file)
      .then((one) => one.isFile())
      .catch(() => false);
    return isFile ? { text: await readFile(file, "utf8") } : undefined;
  }
  const shown = await Exec.ask({ args: ["-C", root, "show", side.spec] });
  return shown.isOk ? { text: shown.stdout } : undefined;
};

const of = async (options: GitDiffOptions): Promise<GitDiff> => {
  const MAX_BYTES = 4 * 1024 * 1024;
  const { root, path } = options;
  const { after, before } = SIDES[options.scope](options);
  const [was, now] = await Promise.all([
    contentOf({ path, root, side: before }),
    contentOf({ path, root, side: after }),
  ]);
  const texts = [was?.text ?? "", now?.text ?? ""];
  if (texts.some((one) => one.includes("\0"))) return { reason: "binary" };
  if (texts.some((one) => one.length > MAX_BYTES)) return { reason: "too-large" };
  const original = Lines.split(was?.text ?? "");
  const current = Lines.split(now?.text ?? "");
  return {
    file: {
      changes: Lines.changes(original, current),
      current,
      original,
      path: join(root, path),
      turns: [],
      ...(was ? {} : { isNew: true as const }),
      ...(now ? {} : { isDeleted: true as const }),
    },
  };
};

export const Diffs = { of };
