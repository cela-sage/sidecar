import z from "zod";
import * as Events from "~~/server/db/events";
import { Git } from "~~/server/utils/git";
import { gitConversationOf } from "~~/server/utils/git/route";

const Lines = z.array(z.number().int().min(0));
const Body = z.union([
  z.object({ isOn: z.boolean(), paths: z.array(z.string().min(1)).min(1) }),
  z.object({
    from: z.string().min(1).optional(),
    isOn: z.boolean(),
    path: z.string().min(1),
    rows: z.object({ new: Lines, old: Lines }),
    stamp: z.string().min(1),
  }),
  z.object({ isOn: z.boolean(), path: z.string().min(1).optional(), turn: z.number().int().min(0) }),
]);

export default defineEventHandler(async (event): Promise<void> => {
  const { cwd, key } = gitConversationOf(event);
  const ask = await readValidatedBody(event, (raw) => Body.parse(raw));
  await Git.stage(cwd, "turn" in ask ? { ...ask, key } : ask);
  Events.publish({ topic: "git.changed", key, data: { key } });
});
