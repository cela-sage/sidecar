import type { TaskFile } from "../types/workstream/state.ts";
import { Workstreams } from "./workstream/name.ts";

const TEAM = "QA";
const AGENT = "qa";

const isTeam = ({ title, task }: Pick<TaskFile, "title" | "task">): boolean =>
  title === TEAM && Workstreams.isTeam(task);

export const QaSeat = { AGENT, TEAM, isTeam };
