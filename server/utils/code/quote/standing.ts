import { existsSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { readTextSafe } from "../../../../lib/file.ts";
import { Git } from "../../../../lib/git.ts";
import { Projects } from "../../../../lib/project/store.ts";
import type { CodeChanged, CodeLineAt, CodeLogRow, CodeQuoted } from "../../../../shared/types/code.ts";
import type { GitCrew } from "../../../../shared/types/git/person.ts";
import { filled } from "../../../../shared/utils/filled.ts";
import { Logs } from "../../git/log.ts";
import { Makers } from "../../git/maker/who.ts";
import { GitPlace, type GitPlaceAt } from "../../git/place.ts";
import { WorktreeBook } from "../../worktree/book.ts";
import type { CodeQuote } from "./check.ts";
import { QuoteLines } from "./lines.ts";

interface Asked extends CodeQuote {
  crew: GitCrew;
}

interface Seen {
  after?: string;
  from?: number;
}

interface Changing {
  at: CodeLineAt;
  crew: GitCrew;
  place: GitPlaceAt;
  after?: string;
}

interface Looked extends CodeQuote {
  root: string;
}

// Lines that stood longer ago than this many changes of their file are told as changed, with nobody named.
const MOST = 40;

/** The file now. Once a worktree is gone its work is in the folder it was made from. */
const homeOf = (path: string): string => {
  const base = WorktreeBook.baseOf(path);
  if (!base) return path;
  const home = WorktreeBook.homeIn(base);
  const [name = "", ...rest] = relative(home, path).split(sep);
  return existsSync(join(home, name)) ? path : join(base, ...rest);
};

/** The newest commit that still had the lines, and the one after it. */
const lastSeen = async ({ code, path, root }: Looked): Promise<Seen> => {
  const named = relative(root, path);
  const log = await Git.ask(root, "log", "--format=%H", `--max-count=${MOST}`, "HEAD", "--", named);
  let after: string | undefined;
  for (const sha of log?.split("\n").filter(Boolean) ?? []) {
    const text = (await Git.ask(root, "show", `${sha}:${named}`)) ?? "";
    const [from] = QuoteLines.startsOf(text, code);
    if (from) return { from, ...filled({ after }) };
    after = sha;
  }
  return {};
};

const rowOf = async ({
  crew,
  root,
  sha,
}: {
  crew: GitCrew;
  root: string;
  sha: string;
}): Promise<CodeLogRow | undefined> => {
  const remotes = await Git.read(root, "remote");
  const commits = await Logs.rows({ args: ["--no-walk=unsorted"], hasRemote: !!remotes.trim(), revs: [sha], root });
  const [row] = await Makers.attach({ commits, crew, root });
  return row;
};

const folderOf = async ({ common }: GitPlaceAt): Promise<string | undefined> => {
  for (const folder of Projects.list().flatMap(({ folders }) => folders))
    if ((await GitPlace.at(folder))?.common === common) return folder;
  return undefined;
};

/** What changed the lines after the last commit that had them, or the work in hand when that is the newest one. */
const changedIn = async ({ after, at, crew, place }: Changing): Promise<CodeChanged | undefined> => {
  const [commit, folder] = await Promise.all([
    after ? rowOf({ crew, root: place.root, sha: after }) : undefined,
    folderOf(place),
  ]);
  return folder ? { at, folder, tree: place.root, ...filled({ branch: place.branch, commit }) } : undefined;
};

/** Where the lines an agent showed are now, and who changed them since. It never takes other lines for them. */
const of = async ({ code, crew, path }: Asked): Promise<CodeQuoted> => {
  const now = homeOf(path);
  const [from] = QuoteLines.startsOf(readTextSafe(now) ?? "", code);
  if (from) return { from, kind: "here", path: now };
  const place = await GitPlace.at(now);
  const { after, from: line } = place ? await lastSeen({ code, path: now, root: place.root }) : {};
  if (!place || !line) return { kind: now === path ? "changed" : "unknown", path: now };
  const at = { line, path: relative(place.root, now) };
  return { kind: "changed", path: now, ...filled({ by: await changedIn({ at, crew, place, ...filled({ after }) }) }) };
};

export const QuoteStanding = { of };
