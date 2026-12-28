import type { PullChecks, PullSeen } from "~~/shared/types/pull";

const checksOf = ({ failed, passed, waiting }: PullChecks): string => {
  const all = failed + passed + waiting;
  if (failed) return `${failed} of ${plural(all, "check")} failed`;
  return waiting ? `${passed} of ${plural(all, "check")} passed` : "";
};

const openOf = ({ checks, isBlocked, isConflicted, review, state }: PullSeen): string => {
  if (isConflicted) return "Conflicts with its base";
  const going = checksOf(checks);
  if (going) return going;
  if (review === "changes") return "Changes asked";
  if (review === "asked") return "Waits for a review";
  if (state === "draft") return "Draft";
  return isBlocked ? "GitHub holds it" : "Ready to merge";
};

const ENDED: Partial<Record<PullSeen["state"], string>> = { closed: "Closed", merged: "Merged" };

const lineOf = (pull: PullSeen): string => {
  const ended = ENDED[pull.state];
  if (!ended) return openOf(pull);
  if (!pull.overAt) return ended;
  return When.isToday(pull.overAt) ? `${ended} at ${When.clock(pull.overAt)}` : `${ended} on ${When.day(pull.overAt)}`;
};

const isMoving = ({ checks, state }: PullSeen): boolean => !!checks.waiting && (state === "open" || state === "draft");

export const PullLook = { isMoving, lineOf };
