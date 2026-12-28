import z from "zod";
import { BlockedAsk } from "~~/server/utils/permission/ask";
import { PermissionDialog } from "~~/server/utils/permission/dialog";
import { Param, route } from "~~/server/utils/route";

const Body = z.object({ command: z.string().min(1) });

export default route({ key: Param, body: Body }, async ({ key, body: { command } }): Promise<void> => {
  await BlockedAsk.ran(key, command);
  PermissionDialog.ran(key, command);
});
