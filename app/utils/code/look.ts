import { Agent } from "@cela/design";
import type { CodeAgent, CodeBranch, CodePull } from "~~/shared/types/code";

const hueOf = (agent?: CodeAgent): string | undefined =>
  agent && Agent.hue(faceColorOf({ ...agent.face, role: agent.role }));

/** A PR is merged on GitHub, and a branch without one into main here. */
const canMerge = ({ commits, isConflicted, isMain }: CodeBranch, pull?: CodePull): boolean =>
  !!commits && !isMain && !isConflicted && !pull?.isDraft;

export const CodeLook = { canMerge, hueOf };
