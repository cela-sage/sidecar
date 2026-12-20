import { Dismissal, type Dismissed } from "~~/server/utils/tasks/dismissal/run";
import { TaskRoute } from "~~/server/utils/workstream/route";

export default defineEventHandler(async (event): Promise<Dismissed> => {
  const { session, targets, ...rest } = await readValidatedBody(event, (raw) => Dismissal.Body.parse(raw));
  return await Dismissal.run({ target: "project", given: targets, ...rest }, session).catch(TaskRoute.refused);
});
