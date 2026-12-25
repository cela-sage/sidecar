import { Background } from "~~/server/utils/conversation/process/background";
import { Param, route } from "~~/server/utils/route";
import type { WorkflowList } from "~~/shared/types/conversation/background";

export default route({ key: Param }, ({ key }): WorkflowList => Background.workflowsOf(key));
