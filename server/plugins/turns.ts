import { isLiveRoot } from "~~/lib/sidecar/paths.ts";
import { LiveMods } from "~~/server/utils/conversation/process/mod";
import { TurnBus } from "~~/server/utils/conversation/turn/bus";
import { QuietTurns } from "~~/server/utils/conversation/turn/quiet";
import { SessionCommands } from "~~/server/utils/command";
import { LiveTurns } from "~~/server/utils/conversation/turn/live";
import { Latest } from "~~/server/utils/conversation/list/latest";
import { keyOf } from "~~/server/utils/conversation/list/paths";
import { liveEntries } from "~~/server/utils/conversation/list/registry";

// A turn a mod opened before this server started was told to the last one, so Claude Code's own status reopens it.
const reopenTurns = (): void => {
  for (const { id, status, statusUpdatedAt = 0 } of liveEntries()) {
    const key = keyOf(id);
    const isInTurn = status === "busy" || status === "waiting";
    if (isInTurn && SessionCommands.heardAt(key)) TurnBus.edge(key, { turn: true, at: statusUpdatedAt });
  }
};

export default defineNitroPlugin(() => {
  reopenTurns();
  if (isLiveRoot())
    void LiveMods.refresh().catch((error: unknown) => console.error("[mod] could not refresh every agent", error));
  LiveTurns.heard.on("turned", ({ key, turns }) => {
    QuietTurns.heard(key, turns);
    TurnBus.heard(key, turns);
  });
  LiveTurns.heard.on("turned", Latest.hear);
  LiveTurns.heard.on("missed", Latest.forget);
});
