import { isKey } from "~~/server/utils/conversation/list/paths";
import { customTitleOf } from "~~/server/utils/conversation/list/title";
import { transcriptOf } from "~~/server/utils/conversation/list/transcripts";
import { Seating } from "~~/server/utils/team/seating";

// A transcript not found yet counts as named, so nobody is asked twice, and a little one keeps its job's name.
export default defineEventHandler((event): { isNameless: boolean } => {
  const key = getRouterParam(event, "key") || "";
  const isNamed = Seating.of(key)?.role === "OA";
  const transcript = isKey(key) && !isNamed ? transcriptOf(key) : undefined;
  return { isNameless: !!transcript && !customTitleOf(transcript) };
});
