import z from "zod";
import { SessionCommands } from "~~/server/utils/command";
import { ownRoute } from "~~/server/utils/route";
import { SlashCommand } from "~~/shared/utils/command";

const Body = z.object({ name: z.string().refine(SlashCommand.isName) });

export default ownRoute({ body: Body }, ({ body: { name } }): { done: true } => {
  SessionCommands.use(name);
  return { done: true };
});
