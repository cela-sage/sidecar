import z from "zod";
import { Brief } from "~~/server/utils/brief";
import { route } from "~~/server/utils/route";
import { TaskCaller } from "~~/server/utils/workstream/caller";
import type { Brief as BriefShape } from "~~/shared/types/brief";
import { filled } from "~~/shared/utils/filled";

const Body = z.object({ session: z.string(), since: z.iso.date().optional() });

export default route({ body: Body }, ({ body: { session, since } }): Promise<BriefShape> => {
  const reader = TaskCaller.of(session).key;
  return Brief.of(filled({ since, reader }));
});
