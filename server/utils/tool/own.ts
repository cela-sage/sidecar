import type { ToolName } from "../../../shared/utils/tool/name.ts";
import type { ToolCall, ToolRun } from "./bind.ts";
import { CommentsRuns } from "./comments.ts";
import { HelperRuns } from "./helper.ts";
import { ForgetRuns, RememberRuns } from "./memory.ts";
import { PersonalityRuns } from "./personality.ts";
import { ProjectRuns } from "./project.ts";
import { RelayRuns } from "./relay.ts";
import { RoutineRuns } from "./routine.ts";
import { SearchRuns } from "./search.ts";
import { TaskRuns } from "./task/index.ts";
import { WaitRuns } from "./wait.ts";

const RUNS: Record<ToolName, ToolRun> = {
  task: TaskRuns,
  relay: RelayRuns,
  search: SearchRuns,
  wait: WaitRuns,
  routine: RoutineRuns,
  project: ProjectRuns,
  helper: HelperRuns,
  remember: RememberRuns,
  forget: ForgetRuns,
  personality: PersonalityRuns,
  comments: CommentsRuns,
};

const run = (name: ToolName, call: ToolCall): Promise<string> => RUNS[name](call);

export const OwnTools = { run };
