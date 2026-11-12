import { readTextSafe } from "~~/lib/files.ts";
import { OwnPage } from "~~/server/utils/own-page";
import { artifactsOf, keysWithArtifacts } from "~~/server/utils/sessions/artifact-lists";
import { sendToInbox } from "~~/server/utils/sessions/inbox";
import { keyOf } from "~~/server/utils/sessions/paths";
import { keyFileOf, liveEntries } from "~~/server/utils/sessions/registry";
import type { DeliveryRefusal } from "~~/shared/types/session";
import { isObject } from "~~/lib/text";

type Kind = "approval" | "comment";

interface MessageBody {
  slug: string;
  kind: Kind;
  text: string;
}

type MessageResponse =
  { delivered: true; session: string } | { delivered: false; reason: "unknown-slug" | DeliveryRefusal };

const isKind = (value: unknown): value is Kind => {
  return value === "approval" || value === "comment";
};

const payloadOf = (raw: unknown): MessageBody | undefined => {
  if (!isObject(raw)) return undefined;
  const record = raw as Record<string, unknown>;
  const slug = typeof record.slug === "string" ? record.slug.trim() : "";
  const text = typeof record.text === "string" ? record.text : "";
  if (!slug || !text || !isKind(record.kind)) return undefined;
  return { slug, kind: record.kind, text };
};

export default defineEventHandler(async (event): Promise<MessageResponse> => {
  const body = payloadOf(await readBody(event));
  if (!body) return { delivered: false, reason: "refused-by-inbox" };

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
