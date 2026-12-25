import z from "zod";
import * as Events from "~~/server/db/events.ts";
import { Landings } from "~~/server/utils/conversation/reach/landing";
import { route, SessionKey } from "~~/server/utils/route";
import { ChannelNote } from "~~/shared/utils/channel/note";
import { SignedRelay } from "~~/shared/utils/conversation/relay";

const Body = z.object({
  text: z.string().min(1),
  plugin: z.string().optional(),
  isDropped: z.boolean().default(false),
});

export default route({ key: SessionKey, body: Body }, ({ key, body: { text, plugin, isDropped } }): void => {
  Landings.tell({ key, text, isDropped });
  if (isDropped) return;
  const via = ChannelNote.isNote(plugin) || SignedRelay.parse(text) ? ({ via: "channel" } as const) : {};
  Events.publish({ topic: "message.landed", key, data: { key, text, ...via } });
});
