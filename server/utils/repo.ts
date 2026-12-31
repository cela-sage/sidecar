import { Github, type RepoSeen } from "../../lib/github.ts";
import { Pace } from "../../lib/pace.ts";
import { Refusal } from "../../lib/refusal.ts";

const FRESH_MS = 110_000;
const NAME = /^[\w.-]+\/[\w.-]+$/;

const held = Pace.kept<Promise<RepoSeen>>(FRESH_MS);

const view = async (of: string): Promise<RepoSeen> => {
  if (!NAME.test(of)) throw new Refusal(`${of} is no repo: name one as owner/repo`, 2);
  return held.of(of.toLowerCase(), () => Github.repo(of));
};

/** One read for everyone who follows the same repo, and a new one about every two minutes. */
export const RepoLooks = { view };
