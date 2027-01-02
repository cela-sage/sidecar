import type { AttachmentTone, IconName } from "@cela/design";
import type { GithubState } from "~~/shared/types/github";
import { GithubLink } from "~~/shared/utils/github";
import { Pulls } from "~~/shared/utils/pull";

interface Look {
  icon: IconName;
  says: string;
  tone: AttachmentTone;
}

const LOOKS: Record<GithubState, Look> = {
  dropped: { icon: "circleSlash", says: "Closed", tone: "quiet" },
  failed: { icon: "circleX", says: "Failed", tone: "danger" },
  open: { icon: "circleDot", says: "Open", tone: "success" },
  passed: { icon: "circleCheck", says: "Passed", tone: "success" },
  running: { icon: "circleDot", says: "Running", tone: "pending" },
  solved: { icon: "circleCheck", says: "Solved", tone: "merged" },
  stopped: { icon: "circleSlash", says: "Stopped", tone: "quiet" },
};

const of = (state: GithubState): Look => LOOKS[state];

const titleOf = (url: string): string | undefined => {
  const pull = Pulls.refOf(url);
  if (pull) return `PR ${pull.number}`;
  const ref = GithubLink.refOf(url);
  return ref && (ref.kind === "issue" ? `Issue ${ref.number}` : "GitHub run");
};

export const GithubLook = { of, titleOf };
