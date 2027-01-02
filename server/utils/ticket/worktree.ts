import { existsSync } from "node:fs";
import { Git } from "../../../lib/git.ts";
import { Refusal } from "../../../lib/refusal.ts";
import { does, plural } from "../../../shared/utils/text.ts";
import { type AgentWorktree, WorktreeBook } from "../worktree/book.ts";

const treesOf = (slug: string): AgentWorktree[] => WorktreeBook.all().filter(({ ticket }) => ticket === slug);

const pushOf = async ({ path, branch }: AgentWorktree): Promise<string> => {
  if (!branch) return `git -C ${path} switch -c <branch>, then git -C ${path} push -u origin <branch>`;
  return (await Git.ask(path, "rev-parse", "--abbrev-ref", "@{upstream}"))
    ? `git -C ${path} push`
    : `git -C ${path} push -u origin ${branch}`;
};

const unpushedIn = async (path: string): Promise<number> =>
  (await Git.ask(path, "remote")) ? Git.count(path, "HEAD", "--not", "--remotes").catch(() => 0) : 0;

/** Refuses while a worktree the ticket was built in holds work that is not committed and on a remote. */
const demandPushed = async (slug: string): Promise<void> => {
  for (const tree of treesOf(slug).filter(({ path }) => existsSync(path))) {
    const { path } = tree;
    if (await Git.ask(path, "status", "--porcelain"))
      throw new Refusal(
        `${slug} is done once its work is committed, and ${path} has uncommitted changes. Commit them, check that git -C ${path} status --porcelain prints nothing, then say \`done\` again`,
        2,
      );
    const unpushed = await unpushedIn(path);
    if (unpushed)
      throw new Refusal(
        `${slug} is done once its work is pushed, and ${plural(unpushed, "commit")} of ${path} ${does(unpushed, "is")} on no remote. Run ${await pushOf(tree)}, then say \`done\` again`,
        2,
      );
  }
};

const builtIn = (slug: string): string[] =>
  treesOf(slug).flatMap(({ base, branch, path }) => {
    if (!branch) return [];
    if (existsSync(path)) return `It was built in the worktree ${path} on ${branch}.`;
    return `Its worktree on ${branch} was removed and the branch stays, so build again in a new one: git -C ${base} worktree add ${path} ${branch}.`;
  });

export const TicketWorktrees = { builtIn, demandPushed };
