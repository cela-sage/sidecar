import { Probes } from "~~/server/utils/conversation/process/probe";
import { TaskRoute } from "~~/server/utils/workstream/route";

export default defineEventHandler((): { dir: string } => {
  try {
    return { dir: Probes.start() };
  } catch (error) {
    return TaskRoute.refused(error);
  }
});
