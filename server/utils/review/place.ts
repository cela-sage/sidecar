import { existsSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { readTextSafe } from "../../../lib/file.ts";
import type { ReviewPlace } from "../../../shared/types/review.ts";
import { shortSha } from "../../../shared/utils/text.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { shownFolderOf } from "../file/tree.ts";
import { GitPlace, type GitPlaceAt } from "../git/place.ts";
import { ReviewKeep } from "./keep/index.ts";

const checkouts = new Map<string, GitPlaceAt>();

// Asked of git once per folder, since every open conversation reads its place at each change an agent makes.
const checkoutOf = async (folder: string): Promise<GitPlaceAt | undefined> => {
  const held = checkouts.get(folder);
  if (held && existsSync(join(held.root, ".git"))) return held;
  checkouts.delete(folder);
  const found = await GitPlace.at(folder);
  if (found) checkouts.set(folder, found);
  return found;
};

const HEAD = /^ref: refs\/heads\/(.+)$/;

const placed = ({ root, own, isWorktree }: GitPlaceAt): ReviewPlace => {
  const head = (readTextSafe(join(own, "HEAD")) ?? "").trim();
  const branch = HEAD.exec(head)?.[1];
  const name = isWorktree ? basename(root) : (branch ?? shortSha(head));
  return { name, path: root, isWorktree, ...filled({ branch }) };
};

// The shell of an agent that works in a worktree by path stays in the project, so its last edit says where it works.
const editedIn = async (session: string | undefined, folder: string): Promise<GitPlaceAt | undefined> => {
  const last = session ? ReviewKeep.book(session).last : undefined;
  return last && last.folder === folder ? checkoutOf(dirname(last.path)) : undefined;
};

const checkoutFor = async (key: string, folder: string): Promise<GitPlaceAt | undefined> => {
  const [at, edited] = await Promise.all([checkoutOf(folder), editedIn(ReviewKeep.sessionOf(key), folder)]);
  return edited?.isWorktree ? edited : at;
};

const of = async (key: string): Promise<ReviewPlace | undefined> => {
  const folder = shownFolderOf(key);
  const place = folder && (await checkoutFor(key, folder));
  return place ? placed(place) : undefined;
};

const signsOf = async (key: string): Promise<string[]> => {
  const folder = shownFolderOf(key);
  if (!folder) return [];
  const place = await checkoutFor(key, folder);
  return place ? [join(place.own, "HEAD"), join(place.root, ".git")] : [join(folder, ".git")];
};

export const ReviewPlaces = { of, signsOf };
