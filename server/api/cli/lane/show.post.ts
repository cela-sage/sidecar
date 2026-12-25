import { route } from "~~/server/utils/route";
import type { LaneShown } from "~~/shared/types/workstream/lane";
import { LaneCli } from "~~/server/utils/workstream/cli";

const Body = LaneCli.OnTask;

export default route({ body: Body }, ({ body }): Promise<LaneShown> => LaneCli.show(body));
