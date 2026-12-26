import z from "zod";
import { readArtifact } from "~~/server/utils/artifact/page";
import { applyReview, applyWebReview, toAnchor, type ArtifactReviewFail } from "~~/server/utils/comment/change";
import { Param, route } from "~~/server/utils/route";
import type { ArtifactReviewReply } from "~~/shared/types/artifact";

const REFUSAL_STATUS: Record<ArtifactReviewFail, number> = { invalid: 400, "not-found": 409 };

const Text = z.string().optional().catch(undefined);
const Named = z.string().min(1).optional().catch(undefined);
const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("create"), anchor: z.unknown().optional().transform(toAnchor), body: Text }),
  z.object({ action: z.literal("reply"), body: Text, by: Named, id: Named }),
  z.object({ action: z.literal("resolve"), id: Named }),
]);

export default route({ slug: Param, body: Body }, async ({ slug, body }): Promise<ArtifactReviewReply> => {
  const source = await readArtifact(slug);
  if (!source) throw createError({ statusCode: 404, statusMessage: `no artifact matching '${slug}'` });

  const { kind, path } = source;
  const outcome = kind === "web" ? applyWebReview({ ...body, slug }) : applyReview({ ...body, path });
  if (!outcome.ok) throw createError({ statusCode: REFUSAL_STATUS[outcome.reason], statusMessage: outcome.reason });

  return { thread: outcome.thread, threads: outcome.threads };
});
