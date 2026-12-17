import z from "zod";
import { isStoredArtifact, readArtifact, writeArtifact } from "~~/server/utils/artifact/page";
import {
  applyReviewChange,
  applyStoredReview,
  applyWebReview,
  toAnchor,
  type ArtifactReviewFail,
} from "~~/server/utils/comment/seed";
import type { ArtifactReviewReply } from "~~/shared/types/artifact";

const REFUSAL_STATUS: Record<ArtifactReviewFail, number> = { invalid: 400, "no-seed": 404, "not-found": 409 };

const Text = z.string().optional().catch(undefined);
const Named = z.string().min(1).optional().catch(undefined);
const Request = z.discriminatedUnion("action", [
  z.object({ action: z.literal("create"), anchor: z.unknown().optional().transform(toAnchor), body: Text }),
  z.object({ action: z.literal("reply"), body: Text, by: Named, id: Named }),
  z.object({ action: z.literal("resolve"), id: Named }),
]);

export default defineEventHandler(async (event): Promise<ArtifactReviewReply> => {
  const slug = getRouterParam(event, "slug");
  if (!slug) throw createError({ statusCode: 400, statusMessage: "missing slug" });

  const read = Request.safeParse(await readBody(event));
  if (!read.success) throw createError({ statusCode: 400, statusMessage: "invalid review" });
  const body = read.data;

  const source = await readArtifact(slug);
  if (!source) throw createError({ statusCode: 404, statusMessage: `no artifact matching '${slug}'` });

  const apply = () => {
    if (source.kind === "web") return { ...applyWebReview({ ...body, slug }), text: source.text };
    if (isStoredArtifact(source.path)) return applyStoredReview({ ...body, path: source.path, text: source.text });
    return applyReviewChange({ ...body, format: source.format, text: source.text });
  };
  const outcome = apply();
  if (!outcome.ok) throw createError({ statusCode: REFUSAL_STATUS[outcome.reason], statusMessage: outcome.reason });

  if (outcome.text !== source.text) await writeArtifact({ path: source.path, text: outcome.text });
  return { thread: outcome.thread, threads: outcome.threads };
});
