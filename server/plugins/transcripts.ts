import { Documents } from "~~/server/db/documents";
import { keepTitles, Titled } from "~~/server/utils/conversation/list/title";
import { Identified, keepIdentities } from "~~/server/utils/conversation/list/transcripts";

export default defineNitroPlugin(() => {
  keepIdentities(Documents.kept({ kind: "transcript-identity", schema: Identified }));
  keepTitles(Documents.kept({ kind: "transcript-title", schema: Titled }));
});
