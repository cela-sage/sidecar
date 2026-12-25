import z from "zod";
import { SidecarConfig } from "~~/lib/config";
import { ownRoute } from "~~/server/utils/route";
import type { GlobalConfigState } from "~~/shared/types/claude";

const Body = z.object({ isOn: z.boolean() });

export default ownRoute({ body: Body }, ({ body: { isOn } }): GlobalConfigState => {
  SidecarConfig.write({ globalConfig: isOn });
  return { isOn };
});
