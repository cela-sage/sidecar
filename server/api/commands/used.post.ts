import z from "zod";
import { OwnPage } from "~~/server/utils/artifact/own-page";
import { SessionCommands } from "~~/server/utils/command";
import { SlashCommand } from "~~/shared/utils/command";

const Body = z.object({ name: z.string().refine(SlashCommand.isName) });

export default defineEventHandler(async (event): Promise<{ done: true }> => {
  OwnPage.demand(event);
  const { name } = await readValidatedBody(event, (raw) => Body.parse(raw));
  SessionCommands.use(name);
  return { done: true };
});
