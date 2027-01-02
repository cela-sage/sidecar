import { Git } from "../../../lib/git.ts";
import type { CodeRef, CodeRefKind } from "../../../shared/types/code.ts";
import { shortSha } from "../../../shared/utils/text.ts";

/** A branch or a tag with the commit it is on. `upstream` is what git was told it follows. */
export interface CodeTip extends CodeRef {
  at: number;
  authoredAt: number;
  sha: string;
  subject: string;
  isDetached?: boolean;
  upstream?: CodeThere;
}

/** A branch on a remote, which is not there yet where it has no `sha`. */
export interface CodeThere {
  branch: string;
  remote: string;
  sha?: string;
}

export interface CodeThereAsked {
  mainName?: string;
  tip: CodeTip;
  tips: CodeTip[];
}

const ORIGIN = "origin";
const HEAD = "/HEAD";
const TAGS_MOST = 500;
const KINDS: Record<string, CodeRefKind> = { heads: "local", remotes: "remote", tags: "tag" };
const GIVEN = [
  "refname",
  "objectname",
  "*objectname",
  "creatordate:unix",
  "authordate:unix",
  "subject",
  "upstream:remotename",
  "upstream:remoteref",
];
const FORMAT = `--format=${GIVEN.map((one) => `%(${one})`).join("%1f")}`;

const shortOf = (ref: string): string => ref.replace(/^refs\/heads\//, "");

const tipOf = (line: string): CodeTip | undefined => {
  const [ref = "", object = "", peeled, at = "0", authored = "0", subject = "", remote, branch] = line.split("\x1f");
  const [, space = "", ...rest] = ref.split("/");
  const kind = KINDS[space];
  if (!kind || (kind === "remote" && ref.endsWith(HEAD))) return undefined;
  return {
    at: Number(at) * 1000,
    authoredAt: Number(authored) * 1000,
    kind,
    name: rest.join("/"),
    sha: peeled || object,
    subject,
    ...(remote && branch ? { upstream: { branch: shortOf(branch), remote } } : {}),
  };
};

const all = async (root: string): Promise<CodeTip[]> => {
  const read = (...args: string[]): Promise<string> =>
    Git.read(root, "for-each-ref", "--sort=-creatordate", FORMAT, ...args);
  const [branches, tags] = await Promise.all([
    read("refs/heads", "refs/remotes"),
    read(`--count=${TAGS_MOST}`, "refs/tags"),
  ]);
  return `${branches}\n${tags}`.split("\n").flatMap((line) => tipOf(line) ?? []);
};

/** The branches with work main lacks, newest first. */
const openIn = async (root: string, mains: string[]): Promise<string[]> => {
  const lacking = mains.map((main) => `--no-merged=${main}`);
  const raw = await Git.read(
    root,
    "for-each-ref",
    "--sort=-committerdate",
    "--format=%(refname)",
    ...lacking,
    "refs/heads",
  );
  return raw.split("\n").filter(Boolean).map(shortOf);
};

const loose = async (root: string, shas: string[]): Promise<CodeTip[]> => {
  if (!shas.length) return [];
  const raw = await Git.read(root, "log", "--no-walk=unsorted", "--format=%H%x1f%ct%x1f%at%x1f%s", ...shas);
  return raw
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const [sha = "", at = "0", authored = "0", subject = ""] = line.split("\x1f");
      const times = { at: Number(at) * 1000, authoredAt: Number(authored) * 1000 };
      return { ...times, isDetached: true, kind: "local", name: shortSha(sha), sha, subject };
    });
};

/** A branch cut from origin's main follows main, yet it is pushed to a branch of its own name. */
const thereOf = ({ mainName, tip: { name, upstream }, tips }: CodeThereAsked): CodeThere => {
  const isOwn = !!upstream && (name === mainName || upstream.branch !== mainName);
  const there = upstream && isOwn ? upstream : { branch: name, remote: ORIGIN };
  const held = tips.find((one) => one.kind === "remote" && one.name === `${there.remote}/${there.branch}`);
  return { ...there, ...(held ? { sha: held.sha } : {}) };
};

export const CodeRefs = { all, loose, openIn, thereOf };
