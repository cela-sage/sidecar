import z from "zod";
import { ArtifactLists } from "~~/lib/artifact/list";
import { openRecord } from "~~/server/utils/web/records";
import { addressOf } from "~~/lib/web/target";
import { route } from "~~/server/utils/route";
import { isKey } from "~~/server/utils/conversation/list/paths";
import type { WebOpenReply } from "~~/shared/types/web";
import { filled } from "~~/shared/utils/filled";

const Trimmed = z.string().trim().catch("");
const Body = z
  .object({
    url: Trimmed,
    session: Trimmed.transform((text) => text.toLowerCase()),
    title: Trimmed,
    reuse: z.boolean().catch(false),
  })
  .catch({ url: "", session: "", title: "", reuse: false });

export default route({ body: Body }, ({ body }): WebOpenReply => {
  const url = addressOf(body.url);
  if (!url) throw createError({ statusCode: 400, statusMessage: "type an address or something to search for" });
  const isOurs = isKey(body.session);
  const { isNew, record: entry } = openRecord({
    reuse: body.reuse && isOurs ? ArtifactLists.entries(body.session) : [],
    ...filled({ title: body.title }),
    url,
  });
  if (isOurs) ArtifactLists.record(entry.slug, body.session);
  return { isNew, slug: entry.slug, url: entry.url };
});
