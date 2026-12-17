import { Background } from "~~/server/utils/conversation/process/background";
import type { WorkflowList } from "~~/shared/types/conversation/background";

export default defineEventHandler((event): WorkflowList => Background.workflowsOf(getRouterParam(event, "key") || ""));
