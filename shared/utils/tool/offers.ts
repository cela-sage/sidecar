import type { Seat } from "../../types/conversation/status.ts";
import { Acts, type Tool, type ToolOffer } from "./act.ts";
import { CommentsTool } from "./comments.ts";
import { HelperTool } from "./helper.ts";
import { ForgetTool, RememberTool } from "./memory.ts";
import type { ToolName } from "./name.ts";
import { PersonalityTool } from "./personality.ts";
import { ProjectTool } from "./project.ts";
import { RelayTool } from "./relay.ts";
import { RoutineTool } from "./routine.ts";
import { SearchTool } from "./search.ts";
import { TaskTool } from "./task.ts";
import { WaitTool } from "./wait.ts";

const ALL: Record<ToolName, Tool> = {
  task: TaskTool,
  relay: RelayTool,
  search: SearchTool,
  wait: WaitTool,
  routine: RoutineTool,
  project: ProjectTool,
  helper: HelperTool,
  remember: RememberTool,
  forget: ForgetTool,
  personality: PersonalityTool,
  comments: CommentsTool,
};

const offersFor = (seat: Pick<Seat, "role">): ToolOffer[] =>
  Object.values(ALL).flatMap((tool) => Acts.offerOf(tool, seat));

export const Tools = { offersFor };
