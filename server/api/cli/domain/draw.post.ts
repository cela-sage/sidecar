import { IconDrawing } from "~~/server/utils/icon/draw";
import { route } from "~~/server/utils/route";
import { LaneCli } from "~~/server/utils/workstream/cli";

const Body = LaneCli.OnTask.extend({ told: IconDrawing.Asked.shape.told });

export default route({ body: Body }, ({ body }): Promise<{ slug: string }> => LaneCli.drawDomainIcon(body));
