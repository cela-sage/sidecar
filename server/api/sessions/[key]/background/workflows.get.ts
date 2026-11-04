import { Background } from "~~/server/utils/sessions/background";
import type { WorkflowList } from "~~/shared/types/background";

export default defineEventHandler((event): WorkflowList => Background.workflowsOf(getRouterParam(event, "key") || ""));
