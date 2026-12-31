import z from "zod";
import { DockTabs } from "~~/server/utils/dock";
import { ownRoute, SessionKey } from "~~/server/utils/route";
import type { DockTab } from "~~/shared/types/dock";
import { TerminalSize } from "~~/shared/types/terminal";
import { SlashCommand } from "~~/shared/utils/command";

const Body = TerminalSize.extend({
  project: z.string().min(1),
  key: SessionKey,
  typed: z
    .string()
    .refine((line) => !!SlashCommand.parse(line) && !line.includes("\n"), "one slash command")
    .optional(),
});

export default ownRoute({ body: Body }, ({ body }): DockTab => {
  if (body.typed && DockTabs.isWaiting(body.key))
    throw createError({
      statusCode: 409,
      statusMessage: `It waits on a question or a permission, so ${body.typed} was not typed. Answer it, then run ${body.typed} again`,
    });
  return DockTabs.session(body);
});
