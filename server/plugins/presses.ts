import * as Events from "~~/server/db/events.ts";
import { LiveTurns } from "~~/server/utils/conversation/turn/live";
import { PressVersions } from "~~/server/utils/press";

// Claude Code writes a reply to the transcript a moment after the mod tells it, and a card's versions are read there.
const SAVED_MS = 500;

// A card can turn an older one with its id off, so a page that holds the conversation reads its versions again.
export default defineNitroPlugin(() => {
  LiveTurns.heard.on("turned", ({ key, turns }) => {
    if (turns.some((turn) => turn.role === "assistant" && PressVersions.hasId(turn.text)))
      setTimeout(() => Events.publish({ topic: "press.changed", data: { key } }), SAVED_MS);
  });
});
