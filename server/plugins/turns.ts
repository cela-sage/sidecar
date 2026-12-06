import { TurnBus } from "~~/server/utils/sessions/busy";
import { SessionCommands } from "~~/server/utils/sessions/commands";
import { conversationOf } from "~~/server/utils/sessions/conversation";
import { keyOf } from "~~/server/utils/sessions/paths";
import { liveEntries } from "~~/server/utils/sessions/registry";
import { transcriptIndex, transcripts } from "~~/server/utils/sessions/transcripts";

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
  const offsets = new Map([...transcriptIndex()].map(([key, { size }]) => [key, size]));
  transcripts.on("grew", ({ key, path }) => {
    const slice = conversationOf({ key, path, since: offsets.get(key) ?? 0 });
    offsets.set(key, slice.offset);
    if (!slice.turns.length) return;
    transcripts.emit("turned", { key, path, ...slice });
    TurnBus.heard(key, slice.turns);
  });
});
