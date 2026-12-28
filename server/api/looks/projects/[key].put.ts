import z from "zod";
import { ProjectLeadLooks } from "~~/server/utils/look/project-lead";
import { ownRoute, Param } from "~~/server/utils/route";
import { Palette } from "~~/shared/utils/look";

const Body = z.object({ color: Palette.Given });

export default ownRoute({ key: Param, body: Body }, ({ key, body: { color } }): Promise<void> =>
  ProjectLeadLooks.wear(key, color),
);
