import { existsSync, statSync } from "node:fs";
import { basename, join } from "node:path";
import { isEqual } from "es-toolkit";
import z from "zod";
import { SidecarConfig } from "../../../lib/config.ts";
import { Git } from "../../../lib/git.ts";
import { Pace } from "../../../lib/pace.ts";
import { Refusal } from "../../../lib/refusal.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { andList, mintId, plural } from "../../../shared/utils/text.ts";
import { Documents } from "../../db/documents.ts";
import { ChiefOfStaff } from "../chief.ts";
import { deliver } from "../conversation/reach/inbox.ts";
import { Status } from "../git/change/status.ts";
import { removeWorktree } from "./removal.ts";

export interface UnsavedTree {
  path: string;
  base: string;
  branch?: string;
  project?: string;
  /** Why nobody works in it any more, as the start of a sentence. */
  over: string;
}

export interface WorktreeAnswer {
  id: string;
  pick: string;
}

export interface WorktreeAnswered {
  /** What the card says once it is pressed. */
  line: string;
  /** What Chief of Staff hears of it. */
  told: string;
}

const Asked = z.object({
  id: z.string(),
  path: z.string(),
  base: z.string(),
  branch: z.string().optional(),
  /** When Sidecar looked at the files it asks about. */
  at: z.string(),
  files: z.array(z.string()),
});
type Asked = z.infer<typeof Asked>;

const KIND = "worktree-ask";
const KEEP = "Keep it";
const DROP = "Throw it away";
const RETRY_MS = 10 * 60_000;
const FILES_SHOWN = 3;

const tries = Pace.tries(RETRY_MS);

const put = (asked: Asked): void => Documents.put({ kind: KIND, key: asked.path, value: asked });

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
const isAsked = (path: string): boolean => {
  const asked = Documents.get({ kind: KIND, key: path, schema: Asked });
  return !!asked && statSync(path).birthtimeMs <= Date.parse(asked.at);
};

/** Whether what lies there now is not what the user was asked about, by name or by a later write. */
const hasChanged = async ({ at, files, path }: Asked): Promise<boolean> => {
  const isLater = (file: string): boolean =>
    (statSync(join(path, file), { throwIfNoEntry: false })?.ctimeMs ?? 0) > Date.parse(at);
  return !isEqual(await filesIn(path), files) || files.some(isLater);
};

const cardWords = ({ id }: Asked): string => {
  const user = SidecarConfig.user();
  const ask = JSON.stringify({ id, question: "Keep it or throw it away?", choices: [KEEP, DROP] });
  return [
    `Text ${user} once, in two or three short lines: whose work it is, with a ticket by its id alone since the chat shows its title, the file by its name alone, what the change does, as something "left behind" and never "uncommitted", and which answer you would take and why. The question goes in \`ask\`, word for word, with the answer you would take first: \`${ask}\`.`,
    `Sidecar deletes the folder itself, and only when ${user} presses "${DROP}" on that card, so never remove it or undo a change yourself. An answer in words deletes nothing, so send the card again. Sidecar tells you what comes next once it is pressed.`,
  ].join("\n\n");
};

const unsavedWords = (asked: Asked, over: string): string => {
  const { files, path } = asked;
  const shown = files.slice(0, FILES_SHOWN).map((file) => `\`${file}\``);
  const more = files.length - shown.length;
  const where = andList([...shown, ...(more > 0 ? [plural(more, "other file")] : [])]);
  return [
    `${over}, and its git worktree ${path} still holds changes nobody committed, in ${where}. Sidecar removes a worktree once its job ends, and never one with such changes.`,
    `See what they are with \`git -C "${path}" status --short\` and \`git -C "${path}" diff HEAD\`.`,
    cardWords(asked),
  ].join("\n\n");
};

/** Has the project's Chief of Staff ask the user, once, what becomes of changes nobody committed. */
const about = async ({ over, path, base, branch, project }: UnsavedTree): Promise<void> => {
  if (isAsked(path)) return;
  await tries.run(path, async () => {
    const chief = ChiefOfStaff.lasting(project);
    if (!chief) return;
    const asked = { id: mintId(6), path, base, ...filled({ branch }), ...(await looked(path)) };
    const sent = await deliver({ key: chief.key, text: unsavedWords(asked, over) });
    if (sent.delivered) put(asked);
    else console.error(`[worktree] Chief of Staff did not hear about ${path}: ${sent.reason}`);
  });
};

const kept = ({ branch, path }: Asked): string => {
  const user = SidecarConfig.user();
  const place = branch ? "" : `git -C "${path}" switch -c <branch> && `;
  return `${user} pressed "${KEEP}" for ${path}. Commit the changes now: \`${place}git -C "${path}" add -A && git -C "${path}" commit -m "<what they do>"\`. Sidecar then removes the folder, and ${branch ? `the branch ${branch}` : "that branch"} keeps the work. Then text ${user} in one line where it is.`;
};

const dropped = async (asked: Asked): Promise<WorktreeAnswered> => {
  const { base, branch, path } = asked;
  const user = SidecarConfig.user();
  if (existsSync(path) && (await hasChanged(asked))) {
    const now = { ...asked, ...(await looked(path)) };
    put(now);
    const told = `${user} pressed "${DROP}" for ${path}, but what lies there changed since you asked, so nothing was deleted. Look again with \`git -C "${path}" status --short\`, and where something is still uncommitted, ask again.`;
    return { line: "Nothing was deleted, because it changed since", told: `${told}\n\n${cardWords(now)}` };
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

/** Does what the user pressed on the card Chief of Staff was given this id for. Any other card, or another answer, is Chief of Staff's own. */
const answer = async ({ id, pick }: WorktreeAnswer): Promise<WorktreeAnswered | undefined> => {
  const asked = Documents.all(KIND, Asked).find(({ value }) => value.id === id)?.value;
  if (!asked) return undefined;
  if (pick === DROP) return dropped(asked);
  return pick === KEEP ? { line: KEEP, told: kept(asked) } : undefined;
};

export const WorktreeAsk = { about, answer };
