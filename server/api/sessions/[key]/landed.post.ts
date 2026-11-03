import z from "zod";
import * as Events from "~~/lib/sidecar/events.ts";
import { ChannelNote } from "~~/shared/utils/channel-note";
import { SignedRelay } from "~~/shared/utils/signed-relay";

const Key = z.string().regex(/^[0-9a-f]{8}$/);
const Body = z.object({ text: z.string().min(1), plugin: z.string().optional() });

export default defineEventHandler(async (event): Promise<{ landed: boolean }> => {
  const key = Key.safeParse(getRouterParam(event, "key"));
  const body = Body.safeParse(await readBody(event));
  if (!key.success || !body.success) return { landed: false };
  const { text, plugin } = body.data;
  const via = plugin === ChannelNote.ORIGIN || SignedRelay.parse(text) ? ({ via: "channel" } as const) : {};
  Events.publish({ topic: "message.landed", key: key.data, data: { key: key.data, text, ...via } });
  return { landed: true };
});
