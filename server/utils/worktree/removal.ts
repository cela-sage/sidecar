import type { GitLanding } from "../../../shared/types/git/plan.ts";
import { gitCrewOf } from "../git/route.ts";
import { Worktrees } from "../git/worktrees.ts";

export interface WorktreeAt {
  base: string;
  path: string;
}

export interface WorktreeRemoval extends WorktreeAt {
  /** The user threw away the changes in it. */
  isDiscarded?: boolean;
}

/** Removes a worktree the way the Git view does, forced only past changes the user threw away. A removal runs on after `Worktrees.remove` returns, so each change it reports wakes the wait for its last phase. */
export const removeWorktree = async ({ base, path, isDiscarded }: WorktreeRemoval): Promise<GitLanding> => {
  let wake = (): void => {};
  const landing = await Worktrees.remove({
    root: base,
    crew: gitCrewOf(""),
    path,
    isDiscarded,
    onChange: () => wake(),
  });
  while (landing.phase === "running") await new Promise<void>((resolve) => (wake = resolve));
  return landing;
};
