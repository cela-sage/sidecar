import type { ArtifactTask, TaskState, Tester, TicketLabel } from "../types/task.ts";

const DESCRIPTION_MAX = 140;
const NO_EMOJI = "◇";
const TESTER_NAME: Record<Tester, string> = { qa: "QA", you: "you", pr: "the PR" };

const isArchived = (state: TaskState): boolean => state === "archived";

const closes = (state: TaskState): boolean => state === "finished" || isArchived(state);

const isPermanent = ({ kind }: Pick<ArtifactTask, "kind">): boolean => kind === "permanent";

const isDomain = ({ kind }: Pick<ArtifactTask, "kind">): boolean => kind === "domain";

const isTeam = ({ kind, domain }: Pick<ArtifactTask, "kind" | "domain">): boolean => kind === "permanent" && !!domain;

const neverCloses = (task: Pick<ArtifactTask, "kind">): boolean => isPermanent(task) || isDomain(task);

const emojiOf = ({ emoji }: Pick<ArtifactTask, "emoji">): string => emoji || NO_EMOJI;

const isTicket = (task: Pick<ArtifactTask, "kind" | "project">): boolean => !!task.project && !neverCloses(task);

const labelOf = ({ label }: Pick<ArtifactTask, "label">): TicketLabel => label ?? "draft";

const isReady = (task: Pick<ArtifactTask, "bug" | "label">): boolean => !!task.bug || labelOf(task) === "refined";

const handoffOf = (slug: string): string => `${slug}-handoff`;

export const Workstreams = {
  DESCRIPTION_MAX,
  TESTER_NAME,
  closes,
  emojiOf,
  handoffOf,
  isArchived,
  isDomain,
  isPermanent,
  isReady,
  isTeam,
  isTicket,
  labelOf,
  neverCloses,
};
