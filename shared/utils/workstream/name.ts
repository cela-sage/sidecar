import type { ReviewVerdict } from "../../types/workstream/history.ts";
import {
  type ArtifactTask,
  Priority,
  type Settler,
  type TaskState,
  type Tester,
  type TicketLabel,
  type Who,
} from "../../types/workstream/state.ts";

const DESCRIPTION_MAX = 140;
const SLUG_WORDS = 5;
const SETTLER_NAME: Record<Settler, string> = { DL: "the Domain Lead", PL: "the Project Lead" };
const TESTER_NAME: Record<Tester, string> = { qa: "QA", you: "you", pr: "the PR" };

const isArchived = (state: TaskState): boolean => state === "archived";

const isLive = ({ task }: { task: Pick<ArtifactTask, "state"> }): boolean => !isArchived(task.state);

const closes = (state: TaskState): boolean => state === "finished" || isArchived(state);

const isPermanent = ({ kind }: Pick<ArtifactTask, "kind">): boolean => kind === "permanent";

const isDomain = ({ kind }: Pick<ArtifactTask, "kind">): boolean => kind === "domain";

const isRoom = ({ kind }: Pick<ArtifactTask, "kind">): boolean => kind === "room";

const isTeam = ({ kind, domain }: Pick<ArtifactTask, "kind" | "domain">): boolean => kind === "permanent" && !!domain;

const neverCloses = (task: Pick<ArtifactTask, "kind">): boolean => isPermanent(task) || isDomain(task) || isRoom(task);

const isTicket = (task: Pick<ArtifactTask, "kind" | "project">): boolean => !!task.project && !neverCloses(task);

// A finished ticket and one at the user's own check both wait on their word.
const awaitsYou = (task: Pick<ArtifactTask, "kind" | "project" | "review" | "state">): boolean =>
  isTicket(task) && (task.state === "finished" || (task.state === "review" && task.review === "you"));

const labelOf = ({ label }: Pick<ArtifactTask, "label">): TicketLabel => label ?? "draft";

const isReady = (task: Pick<ArtifactTask, "bug" | "label">): boolean => !!task.bug || labelOf(task) === "refined";

const rankOf = ({ priority }: Pick<ArtifactTask, "priority">): number =>
  priority ? Priority.indexOf(priority) : Priority.length;

const slugOf = (title: string): string =>
  title
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .slice(0, SLUG_WORDS)
    .join("-") || "task";

const handoffOf = (slug: string): string => `${slug}-handoff`;

const qaOf = (slug: string): string => `${slug}-qa`;

const settlerOf = (who?: Who): Settler => (who === "PL" ? "PL" : "DL");

const judged = (
  { review, testing = [] }: Pick<ArtifactTask, "review" | "testing">,
  verdict: ReviewVerdict,
): Pick<ArtifactTask, "review" | "state"> => {
  if (verdict === "back") return { state: "todo" };
  const following = review ? testing[testing.indexOf(review) + 1] : undefined;
  if (following) return { state: "review", review: following };
  return { state: review === "qa" ? "finished" : "archived" };
};

export const Workstreams = {
  awaitsYou,
  DESCRIPTION_MAX,
  SETTLER_NAME,
  TESTER_NAME,
  closes,
  handoffOf,
  isArchived,
  isDomain,
  isLive,
  isPermanent,
  isReady,
  isRoom,
  isTeam,
  isTicket,
  judged,
  labelOf,
  neverCloses,
  qaOf,
  rankOf,
  settlerOf,
  slugOf,
};
