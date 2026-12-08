import { liveSessions } from "~~/server/utils/sessions";
import { Seating } from "~~/server/utils/sessions/seating";
import { Spawns } from "~~/server/utils/sessions/spawns";
import { TaskFiles } from "~~/server/utils/tasks/file";

// Conversations started before the sidecar kept seats get the seat their title names, once.
export default defineNitroPlugin(() => {
  try {
    const seated = Seating.backfill({
      sessions: liveSessions(),
      spawned: Spawns.spawners(),
      workstreams: TaskFiles.all(),
    });
    if (seated) console.info(`[seats] seated ${seated} conversations from their titles`);
  } catch (error) {
    console.error("[seats] could not seat conversations from their titles", error);
  }
});
