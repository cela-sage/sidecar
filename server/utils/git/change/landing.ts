import type { GitLanding } from "../../../../shared/types/git/plan.ts";
import { Repo } from "../repo.ts";
import { Runs } from "../runs.ts";

export interface GitLandOptions {
  cwd: string;
  head: string;
  onChange: () => void;
}

const land = async ({ cwd, head, onChange }: GitLandOptions): Promise<GitLanding> => {
  const read = await Repo.read(cwd);
  if (read.kind !== "repo" || !read.planned || read.planned.plan.isOff) {
    throw Runs.refuse("There is nothing to land here.");
  }
  const { planned, repo } = read;
  if (repo.sha !== head) {
    throw Runs.refuse("The branch moved since this was shown, so nothing ran. Look again, then press.");
  }
  const { intro, meta, steps } = planned.plan.panel;
  const landing = Runs.begin(repo.root, { intro, meta, steps, title: "Pushing to the real repo" });

  if (planned.block) {
    Runs.patch(landing, { ...planned.plan.panel, phase: "stopped", retryTip: "Checks the base again" });
    onChange();
    return landing;
  }

  Runs.hold({ lock: planned.facts.base, work: () => Runs.drive({ landing, onChange, planned }), landing, onChange });
  return landing;
};

export const Landing = { land };
