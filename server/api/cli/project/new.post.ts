import z from "zod";
import { ProjectAsk } from "~~/server/utils/project/ask";
import { route } from "~~/server/utils/route";

interface Reply {
  said: string;
}

export default route({ body: z.object({ session: z.string() }) }, ({ body }): Reply => {
  ProjectAsk.start(body.session);
  return { said: "New project is open in the user's window" };
});
