import { isKey } from "~~/server/utils/conversation/list/paths";
import { customTitleOf } from "~~/server/utils/conversation/list/title";
import { transcriptOf } from "~~/server/utils/conversation/list/transcripts";

// A conversation whose transcript is not found yet counts as named, so nobody is asked to name it twice.
export default defineEventHandler((event): { isNameless: boolean } => {
  const key = getRouterParam(event, "key") || "";
  const transcript = isKey(key) ? transcriptOf(key) : undefined;
  return { isNameless: !!transcript && !customTitleOf(transcript) };
});
