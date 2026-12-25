import z from "zod";
import { ArtifactFile } from "~~/server/utils/artifact/file";
import { writeArtifact } from "~~/server/utils/artifact/page";
import { Edits } from "~~/server/utils/edit";
import { Param, route } from "~~/server/utils/route";
import { TaskRoute } from "~~/server/utils/workstream/route";
import type { ArtifactEditReply } from "~~/shared/types/artifact";

const Body = z.object({
  action: z.enum(["accept", "apply", "revert"]).default("apply"),
  id: z.string().default(""),
  path: z.string().default(""),
  replacement: z.string().default(""),
  selection: z.string().default(""),
});

export default route({ slug: Param, body: Body }, async ({ slug, body }): Promise<ArtifactEditReply> => {
  const source = await ArtifactFile.demand(slug);
  const { format } = source;
  if (format !== "html" && format !== "md")
    throw createError({ statusCode: 409, statusMessage: "Only pages and markdown take inline edits" });

  const outcome = Edits.run(format, { ...body, text: source.text });
  if (!outcome.ok) {
    throw createError({
      statusCode: outcome.reason === "invalid" ? 400 : 409,
      statusMessage: Edits.failure(format, outcome.reason),
    });
  }

  await writeArtifact({ path: source.path, text: outcome.text });
  if (body.action === "accept") TaskRoute.edited(source, outcome.text);
  return { id: outcome.id };
});
