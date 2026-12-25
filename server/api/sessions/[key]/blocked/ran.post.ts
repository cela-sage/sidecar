import z from "zod";
import { Blocked } from "~~/server/utils/permission/blocked";
import { Param, route } from "~~/server/utils/route";

const Body = z.object({ command: z.string().min(1) });

export default route({ key: Param, body: Body }, ({ key, body: { command } }): void => {
  Blocked.ran(key, command);
});
