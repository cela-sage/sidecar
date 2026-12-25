import type { ReviewSnapshot } from "~~/shared/types/review";
import { ReviewShown } from "~~/server/utils/review/snapshot";

export default defineEventHandler((event): Promise<ReviewSnapshot> =>
  ReviewShown.of(getRouterParam(event, "key") || ""),
);
