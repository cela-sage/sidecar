import z from "zod";
import { Background } from "~~/server/utils/conversation/process/background";
import { Param, route } from "~~/server/utils/route";

const Body = z.object({ tasks: z.unknown() });

export default route({ key: Param, body: Body }, ({ key, body: { tasks } }): void => Background.heard(key, tasks));
