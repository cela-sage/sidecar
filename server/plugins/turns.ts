import { TurnBus } from "~~/server/utils/conversation/turn/bus";
import { SessionCommands } from "~~/server/utils/command";
import { conversationOf } from "~~/server/utils/conversation/turn/chat";
import { keyOf } from "~~/server/utils/conversation/list/paths";
import { liveEntries } from "~~/server/utils/conversation/list/registry";
import { transcriptIndex, transcripts } from "~~/server/utils/conversation/list/transcripts";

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
