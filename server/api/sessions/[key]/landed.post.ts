import z from "zod";
import * as Events from "~~/server/db/events.ts";
import { Landings } from "~~/server/utils/conversation/reach/landing";
import { ChannelNote } from "~~/shared/utils/channel/note";
import { SignedRelay } from "~~/shared/utils/conversation/relay";

const Key = z.string().regex(/^[0-9a-f]{8}$/);
const Body = z.object({
  text: z.string().min(1),
  plugin: z.string().optional(),
  isDropped: z.boolean().default(false),
});

export default defineEventHandler(async (event): Promise<{ landed: boolean }> => {
  const key = Key.safeParse(getRouterParam(event, "key"));
  const body = Body.safeParse(await readBody(event));
  if (!key.success || !body.success) return { landed: false };
  const { text, plugin, isDropped } = body.data;
  Landings.tell({ key: key.data, text, isDropped });
  if (isDropped) return { landed: false };
  const via = ChannelNote.isNote(plugin) || SignedRelay.parse(text) ? ({ via: "channel" } as const) : {};
  Events.publish({ topic: "message.landed", key: key.data, data: { key: key.data, text, ...via } });
  return { landed: true };
});
