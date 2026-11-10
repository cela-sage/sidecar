import type { ArtifactTask, TaskState } from "../types/task.ts";

const DESCRIPTION_MAX = 140;
const NO_EMOJI = "◇";

const isArchived = (state: TaskState): boolean => state === "archived";

const closes = (state: TaskState): boolean => state === "finished" || isArchived(state);

const isPermanent = ({ kind }: Pick<ArtifactTask, "kind">): boolean => kind === "permanent";

const isDomain = ({ kind }: Pick<ArtifactTask, "kind">): boolean => kind === "domain";

const isTeam = ({ kind, domain }: Pick<ArtifactTask, "kind" | "domain">): boolean => kind === "permanent" && !!domain;

const neverCloses = (task: Pick<ArtifactTask, "kind">): boolean => isPermanent(task) || isDomain(task);

const emojiOf = ({ emoji }: Pick<ArtifactTask, "emoji">): string => emoji || NO_EMOJI;

export const Workstreams = { DESCRIPTION_MAX, closes, emojiOf, isArchived, isDomain, isPermanent, isTeam, neverCloses };
