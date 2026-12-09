import { Probes } from "~~/server/utils/sessions/probes";
import { TaskRoute } from "~~/server/utils/tasks/route";

export default defineEventHandler((): { dir: string } => {
  try {
    return { dir: Probes.start() };
  } catch (error) {
    return TaskRoute.refused(error);
  }
});
