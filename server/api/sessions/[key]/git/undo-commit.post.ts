import z from "zod";
import { GitTab } from "~~/server/utils/git";
import { gitRoute } from "~~/server/utils/git/route";

const Body = z.object({ head: z.string().min(1) });

export default gitRoute(
  { body: Body },
  async ({ cwd, onChange, body: { head } }): Promise<{ body: string; subject: string }> => {
    const message = await GitTab.undoCommit(cwd, head);
    onChange();
    return message;
  },
);
