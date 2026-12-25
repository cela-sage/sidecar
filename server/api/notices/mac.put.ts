import z from "zod";
import { SidecarConfig } from "~~/lib/config";
import { route } from "~~/server/utils/route";
import type { MacNotices } from "~~/shared/types/notice";

const Body = z.object({ isOn: z.boolean() });

export default route({ body: Body }, ({ body: { isOn } }): MacNotices => {
  SidecarConfig.write({ macNotices: isOn });
  return { isOn };
});
