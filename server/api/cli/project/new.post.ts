import z from "zod";
import { NewProject } from "~~/server/utils/project/new";
import { route } from "~~/server/utils/route";

interface Reply {
  said: string;
}

export default route({ body: z.object({ session: z.string() }) }, ({ body }): Reply => {
  NewProject.open(body.session);
  return { said: "New project is open in the user's window" };
});
