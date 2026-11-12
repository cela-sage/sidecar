import { isStoredArtifact, readArtifact, writeArtifact } from "~~/server/utils/artifacts";
import { applyReviewChange, applyStoredReview, applyWebReview, toAnchor } from "~~/server/utils/threads";
import type { ArtifactReviewReply, ArtifactReviewRequest } from "~~/shared/types/artifact";
import { isObject } from "~~/lib/text";

const payloadOf = (raw: unknown): ArtifactReviewRequest | undefined => {
  if (!isObject(raw)) return undefined;
  const rec = raw as Record<string, unknown>;
  const action = rec.action;
  if (action !== "create" && action !== "reply" && action !== "resolve") return undefined;
  const id = typeof rec.id === "string" && rec.id ? rec.id : undefined;
  const body = typeof rec.body === "string" ? rec.body : undefined;
  const by = typeof rec.by === "string" && rec.by ? rec.by : undefined;
  if (action === "create") return { action, anchor: toAnchor(rec.anchor), body };
  if (action === "reply") return { action, body, by, id };
  return { action, id };
};

export default defineEventHandler(async (event): Promise<ArtifactReviewReply> => {
  const slug = getRouterParam(event, "slug");
  if (!slug) throw createError({ statusCode: 400, statusMessage: "missing slug" });

  const body = payloadOf(await readBody(event));
  if (!body) throw createError({ statusCode: 400, statusMessage: "invalid review" });

  const source = await readArtifact(slug);
  if (!source) throw createError({ statusCode: 404, statusMessage: `no artifact matching '${slug}'` });

  const outcome =
    source.kind === "web"
      ? { ...applyWebReview({ ...body, slug }), text: source.text }
      : isStoredArtifact(source.path)
        ? applyStoredReview({ ...body, path: source.path, text: source.text })
        : applyReviewChange({ ...body, format: source.format, text: source.text });
  if (!outcome.ok) {
    throw createError({
      statusCode: outcome.reason === "invalid" ? 400 : outcome.reason === "no-seed" ? 404 : 409,
      statusMessage: outcome.reason,
    });
  }

  if (outcome.text !== source.text) await writeArtifact({ path: source.path, text: outcome.text });
  return { thread: outcome.thread, threads: outcome.threads };
});
