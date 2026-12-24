import { IconDrawing } from "~~/server/utils/icon/draw";
import { LaneCli } from "~~/server/utils/workstream/cli";
import { TaskRoute } from "~~/server/utils/workstream/route";

const Body = LaneCli.OnTask.extend({ told: IconDrawing.Asked.shape.told });

export default defineEventHandler(async (event): Promise<{ slug: string }> => {
  const asked = await readValidatedBody(event, (raw) => Body.parse(raw));
  return await LaneCli.drawDomainIcon(asked).catch(TaskRoute.refused);
});
