import type { ConversationTurn } from "~~/server/utils/conversation/turn/chat";
import { LiveTurns, type LivePlace, type LiveTurned, type LiveWritten } from "~~/server/utils/conversation/turn/live";
import { openSpacing, type SpacedTurns } from "~~/server/utils/conversation/turn/spacing";
import { TurnStates } from "~~/server/utils/conversation/turn/state";
import { Param, route } from "~~/server/utils/route";
import { filled } from "~~/shared/utils/filled";

// A page comes with its place in line and a reconnect with the last one it saw, so nothing said in between is lost.
export default route({ key: Param }, ({ key, event }): Promise<void> => {
  const stream = createEventStream(event);
  const push = ({ turns, cursor }: SpacedTurns): void =>
    void stream.push({ ...filled({ id: cursor }), event: "turns", data: JSON.stringify(turns) });
  const write = (turns: ConversationTurn[]): void =>
    void stream.push({ event: "written", data: JSON.stringify(turns) });
  // The reader goes back to the transcript for what the mod could not tell.
  const reread = (): void => void stream.push({ id: LiveTurns.cursor(), event: "missed", data: key });
  const tellBehind = (isBehind: boolean): void => void stream.push({ event: "behind", data: JSON.stringify(isBehind) });
  const spacing = openSpacing({ behind: tellBehind, turned: push, written: write });

  const onTurned = (one: LiveTurned): void => void (one.key === key && spacing.turned(one));
  const onWritten = (one: LiveWritten): void => void (one.key === key && spacing.written(one.turns));
  const onMissed = (one: LivePlace): void => {
    if (one.key !== key) return;
    spacing.clear();
    reread();
  };

  const since = getHeader(event, "last-event-id") ?? String(getQuery(event).since ?? "");
  const turns = LiveTurns.after(key, since);
  if (turns) push({ turns, cursor: LiveTurns.cursor() });
  else reread();
  write(LiveTurns.written(key));
  tellBehind(false);

  LiveTurns.heard.on("turned", onTurned).on("written", onWritten).on("missed", onMissed);
  const leave = LiveTurns.watch(key);
  const unfollow = TurnStates.follow(key, (state) => void stream.push({ event: "state", data: JSON.stringify(state) }));
  stream.onClosed(() => {
    unfollow();
    LiveTurns.heard.off("turned", onTurned).off("written", onWritten).off("missed", onMissed);
    spacing.clear();
    leave();
  });
  return stream.send();
});
