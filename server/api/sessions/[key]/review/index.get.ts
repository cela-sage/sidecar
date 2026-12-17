import type { ReviewSnapshot } from "~~/shared/types/review";
import { snapshotOf } from "~~/server/utils/review/ledger";
import { keyOf } from "~~/server/utils/conversation/list/paths";
import { liveEntries } from "~~/server/utils/conversation/list/registry";

export default defineEventHandler((event): ReviewSnapshot => {
  const key = getRouterParam(event, "key") || "";
  return snapshotOf({
    key,
    live: liveEntries().some((entry) => keyOf(entry.id) === key),
    withJobs: getQuery(event).jobs === "1",
  });
});
