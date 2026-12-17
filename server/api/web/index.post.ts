import z from "zod";
import { ArtifactLists } from "~~/lib/artifact/list";
import { openRecord } from "~~/server/utils/web/records";
import { addressOf } from "~~/lib/web/target";
import { isKey } from "~~/server/utils/conversation/list/paths";
import type { WebOpenReply } from "~~/shared/types/web";

const Trimmed = z.string().trim().catch("");
const Body = z
  .object({
    url: Trimmed,
    session: Trimmed.transform((text) => text.toLowerCase()),
    title: Trimmed,
    reuse: z.boolean().catch(false),
  })
  .catch({ url: "", session: "", title: "", reuse: false });

export default defineEventHandler(async (event): Promise<WebOpenReply> => {
  const body = Body.parse(await readBody(event));
  const url = addressOf(body.url);
  if (!url) throw createError({ statusCode: 400, statusMessage: "type an address or something to search for" });
  const isOurs = isKey(body.session);
  const { isNew, record: entry } = openRecord({
    reuse: body.reuse && isOurs ? ArtifactLists.entries(body.session) : [],
    ...(body.title ? { title: body.title } : {}),
    url,
  });
  if (isOurs) ArtifactLists.record(entry.slug, body.session);
  return { isNew, slug: entry.slug, url: entry.url };
});
