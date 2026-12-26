import { existsSync, statSync } from "node:fs";
import { basename, join } from "node:path";
import { isEqual } from "es-toolkit";
import z from "zod";
import { SidecarConfig } from "../../../lib/config.ts";
import { Git } from "../../../lib/git.ts";
import { Refusal } from "../../../lib/refusal.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { andList, plural } from "../../../shared/utils/text.ts";
import { Status } from "../git/change/status.ts";
import type { IssueAnswer, IssueAnswered } from "../issue/answer.ts";
import { Issues, type IssueSpot } from "../issue/raise.ts";
import { removeWorktree } from "./removal.ts";

export interface UnsavedTree {
  path: string;
  base: string;
  branch?: string;
  project?: string;
  /** Why nobody works in it any more, as the start of a sentence. */
  over: string;
}

const Asked = z.object({
  path: z.string(),
  base: z.string(),
  branch: z.string().optional(),
  /** When Sidecar looked at the files it asks about. */
  at: z.string(),
  files: z.array(z.string()),
});
type Asked = z.infer<typeof Asked>;

const KEEP = "Keep it";
const DROP = "Throw it away";
const FILES_SHOWN = 3;

const spotOf = (path: string): IssueSpot => ({ kind: "worktree", about: path });

const askedOf = (path: string): Asked | undefined => Issues.of({ ...spotOf(path), schema: Asked })?.facts;

const filesIn = async (path: string): Promise<string[]> => {
  const raw = await Git.read(path, "status", "--porcelain=v2", "-z", "--untracked-files=all");
  const { work } = Status.work({ raw, dir: path, trees: await Status.treesOf(path) });
  return work.map((one) => one.path).toSorted();
};

const looked = async (path: string): Promise<Pick<Asked, "at" | "files">> => {
  const at = new Date().toISOString();
  return { at, files: await filesIn(path) };
};

// A ticket sent back can build in a new folder at the same path, which nobody was asked about.
const isAnother = ({ at, path }: Asked): boolean => statSync(path).birthtimeMs > Date.parse(at);

/** Whether what lies there now is not what the user was asked about, by name or by a later write. */
const hasChanged = async ({ at, files, path }: Asked): Promise<boolean> => {
  const isLater = (file: string): boolean =>
    (statSync(join(path, file), { throwIfNoEntry: false })?.ctimeMs ?? 0) > Date.parse(at);
  return !isEqual(await filesIn(path), files) || files.some(isLater);
};

const cardWords = (id: string): string => {
  const user = SidecarConfig.user();
  const ask = JSON.stringify({ id, choices: [KEEP, DROP] });
  return [
    `Text ${user} once, in two or three short lines: whose work it is, with a ticket by its id alone since the chat shows its title, the file by its name alone, what the change does, as something "left behind" and never "uncommitted", and which answer you would take and why. The answers go in \`ask\`, word for word and with no question, the one you would take first: \`${ask}\`.`,
    `Sidecar deletes the folder itself, and only when ${user} presses "${DROP}" on that card, so never remove it or undo a change yourself. An answer in words deletes nothing, so send the card again. Sidecar tells you what comes next once it is pressed.`,
  ].join("\n\n");
};

const unsavedWords = ({ files, path }: Asked, over: string): string => {
  const shown = files.slice(0, FILES_SHOWN).map((file) => `\`${file}\``);
  const more = files.length - shown.length;
  const where = andList([...shown, ...(more > 0 ? [plural(more, "other file")] : [])]);
  return [
    `${over}, and its git worktree ${path} still holds changes nobody committed, in ${where}. Sidecar removes a worktree once its job ends, and never one with such changes.`,
    `See what they are with \`git -C "${path}" status --short\` and \`git -C "${path}" diff HEAD\`.`,
  ].join("\n\n");
};

/** Nothing is left there to ask about. */
const gone = (path: string): Promise<void> => Issues.over({ ...spotOf(path), line: "Settled, the folder is gone" });

/** Has the project's Chief of Staff ask the user, once, what becomes of changes nobody committed. */
const about = async ({ over, path, base, branch, project }: UnsavedTree): Promise<void> => {
  const before = askedOf(path);
  if (before && !isAnother(before)) return;
  if (before) await gone(path);
  const facts = { path, base, ...filled({ branch }), ...(await looked(path)) };
  const words = (card: string): string => [unsavedWords(facts, over), cardWords(card)].join("\n\n");
  await Issues.raise({ ...spotOf(path), ...filled({ project }), facts, words });
};

const kept = ({ branch, path }: Asked): string => {
  const user = SidecarConfig.user();
  const place = branch ? "" : `git -C "${path}" switch -c <branch> && `;
  return `${user} pressed "${KEEP}" for ${path}. Commit the changes now: \`${place}git -C "${path}" add -A && git -C "${path}" commit -m "<what they do>"\`. Sidecar then removes the folder, and ${branch ? `the branch ${branch}` : "that branch"} keeps the work. Then text ${user} in one line where it is.`;
};

const dropped = async (asked: Asked, card: string): Promise<IssueAnswered> => {
  const { base, branch, path } = asked;
  const user = SidecarConfig.user();
  if (existsSync(path) && (await hasChanged(asked))) {
    Issues.renew({ ...spotOf(path), facts: { ...asked, ...(await looked(path)) } });
    const told = `${user} pressed "${DROP}" for ${path}, but what lies there changed since you asked, so nothing was deleted. Look again with \`git -C "${path}" status --short\`, and where something is still uncommitted, ask again.`;
    return { line: "Nothing was deleted, because it changed since", told: `${told}\n\n${cardWords(card)}` };
  }
  if (existsSync(path)) {
    const landing = await removeWorktree({ base, path, isDiscarded: true });
    if (landing.phase !== "done")
      throw new Refusal(`${basename(path)} is still there: ${landing.intro ?? landing.title}`);
    console.info(`[worktree] removed ${path} with its changes, as ${user} pressed`);
  }
  const stays = branch ? ` The branch ${branch} stays.` : "";
  const told = `${user} pressed "${DROP}", so Sidecar deleted ${path} with the changes in it.${stays} Text ${user} in one line that it is gone, and do nothing else about it.`;
  return { line: DROP, told };
};

const answer = async ({ about: path, pick }: IssueAnswer): Promise<IssueAnswered | undefined> => {
  const issue = Issues.of({ ...spotOf(path), schema: Asked });
  if (!issue) return undefined;
  const { card, facts } = issue;
  if (pick === DROP) return dropped(facts, card);
  return pick === KEEP ? { line: KEEP, told: kept(facts) } : undefined;
};

export const WorktreeAsk = { about, answer, gone };
