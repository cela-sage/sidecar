import type { TaskState } from "../types/task.ts";

const DESCRIPTION_MAX = 140;

const isArchived = (state: TaskState): boolean => state === "archived";

export const Workstreams = { DESCRIPTION_MAX, isArchived };
