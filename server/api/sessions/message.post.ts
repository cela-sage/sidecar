import z from "zod";
import { readTextSafe } from "~~/lib/file.ts";
import { OwnPage } from "~~/server/utils/artifact/own-page";
import { artifactsOf, keysWithArtifacts } from "~~/server/utils/artifact/list";
import { sendToInbox } from "~~/server/utils/conversation/reach/inbox";
import { keyOf } from "~~/server/utils/conversation/list/paths";
import { keyFileOf, liveEntries } from "~~/server/utils/conversation/list/registry";
import type { DeliveryRefusal } from "~~/shared/types/conversation/status";

const Body = z.object({
  slug: z.string().trim().min(1),
  kind: z.enum(["approval", "comment"]),
  text: z.string().min(1),
});

type MessageResponse =
  { delivered: true; session: string } | { delivered: false; reason: "unknown-slug" | DeliveryRefusal };

export default defineEventHandler(async (event): Promise<MessageResponse> => {
  const read = Body.safeParse(await readBody(event));
  if (!read.success) return { delivered: false, reason: "refused-by-inbox" };
  const body = read.data;

  const keys = keysWithArtifacts().filter((key) => artifactsOf(key).includes(body.slug));
  if (!keys.length) return { delivered: false, reason: "unknown-slug" };

  const wanted = new Set(keys);
  const [entry] = liveEntries()
    .filter((one) => wanted.has(keyOf(one.id)))
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  if (!entry) return { delivered: false, reason: "no-live-session" };

  const token = readTextSafe(keyFileOf(entry.pid))?.trim();
  if (!entry.messagingSocketPath || !token) return { delivered: false, reason: "refused-by-inbox" };

  const result = await sendToInbox({
    socketPath: entry.messagingSocketPath,
    token,
    text: body.text,
    slug: body.slug,
    ...OwnPage.sending(event),
  });
  if (!result.ok) return { delivered: false, reason: result.reason };
  return { delivered: true, session: keyOf(entry.id) };
});
