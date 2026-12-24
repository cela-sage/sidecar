import { Links } from "~~/server/utils/link/scan";
import { allTranscripts } from "~~/server/utils/conversation/list/transcripts";
import { LiveTurns } from "~~/server/utils/conversation/turn/live";

// What was said while Sidecar was closed is in the transcript alone, so it is caught up on once, here or when the conversation next speaks.
export default defineNitroPlugin(() => {
  for (const [key, { path }] of allTranscripts()) if (Links.isKept(key)) Links.catchUp({ key, path });

  LiveTurns.heard.on("missed", Links.catchUp);
  LiveTurns.heard.on("turned", ({ key, path, turns }) => {
    if (!Links.isKept(key)) Links.catchUp({ key, path });
    Links.adopt({ key, turns });
  });
});
