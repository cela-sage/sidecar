import type { ConversationTurn } from "~~/server/utils/conversation/turn/chat";
import { LiveTurns, type LivePlace, type LiveTurned, type LiveWritten } from "~~/server/utils/conversation/turn/live";
import { Param, route } from "~~/server/utils/route";

interface Heard {
  turns: ConversationTurn[];
  cursor: string;
}

// A page comes with its place in line and a reconnect with the last one it saw, so nothing said in between is lost.
export default route({ key: Param }, ({ key, event }): Promise<void> => {
  const stream = createEventStream(event);
  const push = ({ turns, cursor }: Heard): void =>
    void stream.push({ id: cursor, event: "turns", data: JSON.stringify(turns) });
  const write = (turns: ConversationTurn[]): void =>
    void stream.push({ event: "written", data: JSON.stringify(turns) });
  // The reader goes back to the transcript for what the mod could not tell.
  const reread = (): void => void stream.push({ id: LiveTurns.cursor(), event: "missed", data: key });

  const onTurned = (one: LiveTurned): void => void (one.key === key && push(one));
  const onWritten = (one: LiveWritten): void => void (one.key === key && write(one.turns));
  const onMissed = (one: LivePlace): void => void (one.key === key && reread());

  const since = getHeader(event, "last-event-id") ?? String(getQuery(event).since ?? "");
  const turns = LiveTurns.after(key, since);
  if (turns) push({ turns, cursor: LiveTurns.cursor() });
  else reread();
  write(LiveTurns.written(key));

  LiveTurns.heard.on("turned", onTurned).on("written", onWritten).on("missed", onMissed);
  const leave = LiveTurns.watch(key);
  stream.onClosed(() => {
    LiveTurns.heard.off("turned", onTurned).off("written", onWritten).off("missed", onMissed);
    leave();
  });
  return stream.send();
});
