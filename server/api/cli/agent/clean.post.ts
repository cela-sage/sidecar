import { SleeperClean, type Cleaned } from "~~/server/utils/sleeper/clean";
import { TaskRoute } from "~~/server/utils/workstream/route";

export default defineEventHandler(async (event): Promise<Cleaned> => {
  const ask = await readValidatedBody(event, (raw) => SleeperClean.Body.parse(raw));
  return await SleeperClean.run(ask).catch(TaskRoute.refused);
});
