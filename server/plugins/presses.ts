import * as Events from "~~/server/db/events.ts";
import { PressVersions } from "~~/server/utils/press";
import { transcripts } from "~~/server/utils/conversation/list/transcripts";

// A card can turn an older one with its id off, so a page that holds the conversation reads its versions again.
export default defineNitroPlugin(() => {
  transcripts.on("turned", ({ key, turns }) => {
    if (turns.some((turn) => turn.role === "assistant" && PressVersions.hasId(turn.text)))
      Events.publish({ topic: "press.changed", data: { key } });
  });
});
