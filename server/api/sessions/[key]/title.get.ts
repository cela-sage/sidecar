import { isKey } from "~~/server/utils/conversation/list/paths";
import { customTitleOf } from "~~/server/utils/conversation/list/title";
import { transcriptOf } from "~~/server/utils/conversation/list/transcripts";

export default defineEventHandler((event): { title?: string } => {
  const key = getRouterParam(event, "key") || "";
  const transcript = isKey(key) ? transcriptOf(key) : undefined;
  const title = transcript && customTitleOf(transcript);
  return title ? { title } : {};
});
