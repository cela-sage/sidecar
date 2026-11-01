import { isAbsolute } from "node:path";
import z from "zod";
import { isOwnOrigin } from "~~/server/utils/dock/origin";
import { DockTabs } from "~~/server/utils/dock/tabs";
import { claudeBinary } from "~~/server/utils/sessions/jobs";
import type { DockTab } from "~~/shared/types/dock";
import { SlashCommand } from "~~/shared/utils/slash-command";

const quoted = (word: string): string => `'${word.replaceAll("'", `'\\''`)}'`;

// The page names a slash command and the server types its CLI form, so no shell text ever comes from the page.
const cliLine = (line: string): string | undefined => {
  const call = SlashCommand.parse(line);
  const args = call && SlashCommand.cliOf(call);
  return args && [claudeBinary(), ...args].map(quoted).join(" ");
};

const Body = z.object({
  project: z.string().min(1),
  folder: z.string().refine(isAbsolute, "an absolute folder").optional(),
  cols: z.number().int().min(2).max(500),
  rows: z.number().int().min(2).max(300),
  typed: z
    .string()
    .transform((line, context) => {
      const cli = cliLine(line);
      if (!cli) context.addIssue({ code: "custom", message: "a slash command the sidecar runs as Claude Code's CLI" });
      return cli ?? "";
    })
    .optional(),
});

export default defineEventHandler(async (event): Promise<DockTab> => {
  if (!isOwnOrigin(getRequestHost(event), getRequestHeader(event, "origin")))
    throw createError({ statusCode: 403, statusMessage: "only the sidecar's own page can open a terminal" });
  const body = await readValidatedBody(event, (raw) => Body.parse(raw));
  return DockTabs.shell(body);
});
