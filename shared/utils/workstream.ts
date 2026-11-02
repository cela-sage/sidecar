import type { ArtifactTask, TaskState } from "../types/task.ts";

const DESCRIPTION_MAX = 140;

const isArchived = (state: TaskState): boolean => state === "archived";

const closes = (state: TaskState): boolean => state === "finished" || isArchived(state);

const isPermanent = ({ kind }: Pick<ArtifactTask, "kind">): boolean => kind === "permanent";

export const Workstreams = { DESCRIPTION_MAX, closes, isArchived, isPermanent };
