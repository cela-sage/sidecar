import z from "zod";
import { readArtifact, writeArtifact } from "~~/server/utils/artifact/page";
import { Edits } from "~~/server/utils/edit";
import { TaskLane } from "~~/server/utils/workstream/lane";
import type { ArtifactEditReply } from "~~/shared/types/artifact";

const Body = z.object({
  action: z.enum(["accept", "apply", "revert"]).default("apply"),
  id: z.string().default(""),
  path: z.string().default(""),
  replacement: z.string().default(""),
  selection: z.string().default(""),
});

export default defineEventHandler(async (event): Promise<ArtifactEditReply> => {
  const slug = getRouterParam(event, "slug");
  if (!slug) throw createError({ statusCode: 400, statusMessage: "missing slug" });

  const body = await readValidatedBody(event, (raw) => Body.parse(raw));

  const source = await readArtifact(slug);
  if (!source || source.kind === "web")
    throw createError({ statusCode: 404, statusMessage: `no artifact matching '${slug}'` });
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
  if (body.action === "accept" && source.task) {
    const file = { path: source.path, slug: source.slug, title: source.title, task: source.task };
    TaskLane.edited({ file, before: source.text, after: outcome.text });
  }
  return { id: outcome.id };
});
