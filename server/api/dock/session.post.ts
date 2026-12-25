import z from "zod";
import { DockTabs, TerminalSize } from "~~/server/utils/dock";
import { Presences } from "~~/server/utils/conversation/list/presence";
import { ownRoute, SessionKey } from "~~/server/utils/route";
import type { DockTab } from "~~/shared/types/dock";
import { SlashCommand } from "~~/shared/utils/command";

const Body = TerminalSize.extend({
  project: z.string().min(1),
  key: SessionKey,
  typed: z
    .string()
    .refine((line) => !!SlashCommand.parse(line) && !line.includes("\n"), "one slash command")
    .optional(),
  window: z.string().min(1).optional(),
});

export default ownRoute({ body: Body }, ({ body }): DockTab => {
  if (body.typed && DockTabs.isWaiting(body.key))
    throw createError({
      statusCode: 409,
      statusMessage: `It waits on a question or a permission, so ${body.typed} was not typed. Answer it, then run ${body.typed} again`,
    });
  if (body.window && Presences.ofKey(body.key) === "offline")
    throw createError({ statusCode: 409, statusMessage: "It is asleep, so looking at it did not wake it" });
  return DockTabs.session(body);
});
