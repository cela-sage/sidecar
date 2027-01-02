import { isLiveRoot } from "~~/lib/sidecar/paths.ts";
import { StillSweep } from "~~/server/utils/ticket/card/still";
import { TicketDispatch } from "~~/server/utils/ticket/dispatch";
import { TicketOver } from "~~/server/utils/conversation/compact/ticket-over";
import { ParentSweep } from "~~/server/utils/ticket/parents";
import { TicketChat } from "~~/server/utils/ticket/chat";

// Nitro waits out open streams before its close hook, while the restart has already ended every pass, so the signal itself marks the stop.
export default defineNitroPlugin((nitro) => {
  for (const signal of ["SIGTERM", "SIGINT"]) process.once(signal, TicketChat.stop);
  try {
    if (isLiveRoot()) TicketChat.resume();
  } catch (error) {
    console.error("[ticket-chat] could not start the passes a restart cut short", error);
  }
  const stops = [TicketOver, TicketDispatch.sweep, ParentSweep.sweep, StillSweep.sweep].map(({ start }) => start());
  nitro.hooks.hook("close", () => {
    for (const stop of stops) stop();
  });
});
