import z from "zod";
import { HelperStore } from "~~/server/utils/helper/store";
import { route } from "~~/server/utils/route";
import { TaskCaller } from "~~/server/utils/workstream/caller";
import type { Helper } from "~~/shared/types/helper";

const Body = z.object({ session: z.string() });

export default route({ body: Body }, ({ body: { session } }): Helper[] => {
  const { seat } = TaskCaller.of(session);
  return HelperStore.all().filter(({ project }) => !seat || project === seat.project);
});
