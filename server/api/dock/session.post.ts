import z from "zod";
import { isOwnOrigin } from "~~/server/utils/dock/origin";
import { DockTabs } from "~~/server/utils/dock/tabs";
import { isKey } from "~~/server/utils/sessions/paths";
import { Presences } from "~~/server/utils/sessions/presence";
import { Terminal } from "~~/server/utils/terminal";
import type { DockTab } from "~~/shared/types/dock";
import { SlashCommand } from "~~/shared/utils/slash-command";

const Body = z.object({
  project: z.string().min(1),
  key: z.string().toLowerCase().refine(isKey, "a session's 8-hex key"),
  cols: z.number().int().min(2).max(500),
  rows: z.number().int().min(2).max(300),
  typed: z
    .string()
    .refine((line) => !!SlashCommand.parse(line) && !line.includes("\n"), "one slash command")
    .optional(),
  automatic: z.boolean().optional(),
});

export default defineEventHandler(async (event): Promise<DockTab> => {
  if (!isOwnOrigin(getRequestHost(event), getRequestHeader(event, "origin")))
    throw createError({ statusCode: 403, statusMessage: "only the sidecar's own page can attach" });
  const body = await readValidatedBody(event, (raw) => Body.parse(raw));
  if (body.typed && DockTabs.isWaiting(body.key))
    throw createError({
      statusCode: 409,
      statusMessage: `It waits on a question or a permission, so ${body.typed} was not typed. Answer it, then run ${body.typed} again`,
    });
  if (body.automatic && Presences.ofKey(body.key) === "offline")
    throw createError({ statusCode: 409, statusMessage: "It is offline, so looking at it did not wake it" });
  Terminal.release(body.key);
  return DockTabs.session(body);
});
