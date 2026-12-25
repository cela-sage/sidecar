import z from "zod";
import { SidecarConfig } from "~~/lib/config";
import { route } from "~~/server/utils/route";
import type { UserName } from "~~/shared/types/user";

const NAME_MAX = 60;
const Body = z.object({ name: z.string().trim().min(1).max(NAME_MAX) });

export default route({ body: Body }, ({ body: { name } }): UserName => {
  SidecarConfig.write({ user: name });
  return { name };
});
