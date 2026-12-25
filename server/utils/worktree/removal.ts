import type { GitLanding } from "../../../shared/types/git/plan.ts";
import { gitCrewOf } from "../git/route.ts";
import { Worktrees } from "../git/worktrees.ts";

export interface WorktreeAt {
  base: string;
  path: string;
}

/** Removes a worktree the way the Git view does, never forced. A removal runs on after `Worktrees.remove` returns, so each change it reports wakes the wait for its last phase. */
export const removeWorktree = async ({ base, path }: WorktreeAt): Promise<GitLanding> => {
  let wake = (): void => {};
  const landing = await Worktrees.remove({ root: base, crew: gitCrewOf(""), path, onChange: () => wake() });
  while (landing.phase === "running") await new Promise<void>((resolve) => (wake = resolve));
  return landing;
};
