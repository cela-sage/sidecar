import type { AttachmentTone, IconName } from "@cela/design";
import type { PullChecks, PullSeen } from "~~/shared/types/pull";

const checksOf = ({ failed, passed, waiting }: PullChecks): string => {
  const all = failed + passed + waiting;
  if (failed) return `${failed} of ${plural(all, "check")} failed`;
  return waiting ? `${passed} of ${plural(all, "check")} passed` : "";
};

const READY = "Ready to merge";

const openOf = ({ checks, isBlocked, isConflicted, review, state }: PullSeen): string => {
  if (isConflicted) return "Conflicts with its base";
  const going = checksOf(checks);
  if (going) return going;
  if (review === "changes") return "Changes asked";
  if (review === "asked") return "Waits for a review";
  if (state === "draft") return "Draft";
  return isBlocked ? "GitHub holds it" : READY;
};

const ENDED: Partial<Record<PullSeen["state"], string>> = { closed: "Closed", merged: "Merged" };

const lineOf = (pull: PullSeen): string => {
  const ended = ENDED[pull.state];
  if (!ended) return openOf(pull);
  if (!pull.overAt) return ended;
  return When.isToday(pull.overAt) ? `${ended} at ${When.clock(pull.overAt)}` : `${ended} on ${When.day(pull.overAt)}`;
};

const isMoving = ({ checks, state }: PullSeen): boolean => !!checks.waiting && (state === "open" || state === "draft");

const ICONS: Record<PullSeen["state"], IconName> = {
  closed: "gitPullRequestClosed",
  draft: "gitPullRequestDraft",
  merged: "gitMerge",
  open: "gitPullRequest",
};

const iconOf = ({ state }: PullSeen): IconName => ICONS[state];

const OVER: Partial<Record<PullSeen["state"], AttachmentTone>> = { closed: "danger", merged: "merged" };

const toneOf = (pull: PullSeen): AttachmentTone => {
  const over = OVER[pull.state];
  if (over) return over;
  if (pull.isConflicted || pull.checks.failed) return "danger";
  if (pull.state === "draft" && !pull.checks.waiting) return "quiet";
  return openOf(pull) === READY ? "success" : "pending";
};

export const PullLook = { iconOf, isMoving, lineOf, toneOf };
