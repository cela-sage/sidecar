import z from "zod";
import { ProjectAsk } from "~~/server/utils/project/ask";
import { route } from "~~/server/utils/route";

interface Reply {
  said: string;
}

export default route({ body: z.object({ project: z.string().min(1), session: z.string() }) }, ({ body }): Reply => {
  const name = ProjectAsk.folders(body);
  return { said: `The folder picker for ${name} is open in the user's window` };
});
