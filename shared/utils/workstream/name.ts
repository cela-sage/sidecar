import type { ReviewVerdict } from "../../types/workstream/history.ts";
import {
  type ArtifactTask,
  Priority,
  type Settler,
  type TaskState,
  type TicketLabel,
  type Who,
} from "../../types/workstream/state.ts";

const DESCRIPTION_MAX = 140;
const SLUG_WORDS = 5;
const SETTLER_NAME: Record<Settler, string> = { DL: "the Domain Lead", PL: "the Project Lead" };
const JUDGED: Record<ReviewVerdict, TaskState> = { back: "todo", pass: "archived" };

const isArchived = (state: TaskState): boolean => state === "archived";

const isLive = ({ task }: { task: Pick<ArtifactTask, "state"> }): boolean => !isArchived(task.state);

const closes = (state: TaskState): boolean => state === "finished" || isArchived(state);

const isPermanent = ({ kind }: Pick<ArtifactTask, "kind">): boolean => kind === "permanent";

const isDomain = ({ kind }: Pick<ArtifactTask, "kind">): boolean => kind === "domain";

const isRoom = ({ kind }: Pick<ArtifactTask, "kind">): boolean => kind === "room";

const isTeam = ({ kind, domain }: Pick<ArtifactTask, "kind" | "domain">): boolean => kind === "permanent" && !!domain;

const neverCloses = (task: Pick<ArtifactTask, "kind">): boolean => isPermanent(task) || isDomain(task) || isRoom(task);

const isTicket = (task: Pick<ArtifactTask, "kind" | "project">): boolean => !!task.project && !neverCloses(task);

const awaitsYou = (task: Pick<ArtifactTask, "kind" | "project" | "state">): boolean =>
  isTicket(task) && task.state === "finished";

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

const settlerOf = (who?: Who): Settler => (who === "PL" ? "PL" : "DL");

export const Workstreams = {
  awaitsYou,
  DESCRIPTION_MAX,
  JUDGED,
  SETTLER_NAME,
  closes,
  isArchived,
  isDomain,
  isLive,
  isPermanent,
  isReady,
  isRoom,
  isTeam,
  isTicket,
  labelOf,
  neverCloses,
  rankOf,
  settlerOf,
  slugOf,
};
