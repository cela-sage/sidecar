import { isStoredArtifact, readArtifact, writeArtifact } from "~~/server/utils/artifacts";
import {
  applyReviewChange,
  applyStoredReview,
  applyWebReview,
  toAnchor,
  type ArtifactReviewFail,
} from "~~/server/utils/threads";
import type { ArtifactReviewReply, ArtifactReviewRequest } from "~~/shared/types/artifact";
import { isObject } from "~~/lib/text";

const REFUSAL_STATUS: Record<ArtifactReviewFail, number> = { invalid: 400, "no-seed": 404, "not-found": 409 };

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
