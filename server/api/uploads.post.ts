import z from "zod";
import { Refusal } from "~~/lib/refusal";
import { Uploads } from "~~/server/utils/attachment/upload";
import { route } from "~~/server/utils/route";
import type { AttachedFile } from "~~/shared/types/file";

const Query = z.object({ name: z.string().default("") });

const tooLarge = (name: string): Refusal =>
  new Refusal(`${name || "The file"} is over 20 MB. Save it as a file, then drop it here or paste its path.`);

export default route({ query: Query }, async ({ query: { name }, event }): Promise<AttachedFile> => {
  if (Number(getRequestHeader(event, "content-length")) > Uploads.maxBytes) throw tooLarge(name);
  const bytes = await readRawBody(event, false);
  if (!bytes?.length) throw createError({ statusCode: 400, statusMessage: "The file is empty" });
  if (bytes.length > Uploads.maxBytes) throw tooLarge(name);
  return Uploads.attach({ bytes, name });
});
