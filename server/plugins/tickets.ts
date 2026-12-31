import { isLiveRoot } from "~~/lib/sidecar/paths.ts";
import { StillSweep } from "~~/server/utils/ticket/card/still";
import { TicketDispatch } from "~~/server/utils/ticket/dispatch";
import { ParentSweep } from "~~/server/utils/ticket/parents";
import { QaSweep } from "~~/server/utils/ticket/qa";
import { TicketChat } from "~~/server/utils/ticket/chat";
import { TicketWorktrees } from "~~/server/utils/ticket/worktree";

// Nitro waits out open streams before its close hook, while the restart has already ended every pass, so the signal itself marks the stop.
export default defineNitroPlugin((nitro) => {
  for (const signal of ["SIGTERM", "SIGINT"]) process.once(signal, TicketChat.stop);
  try {
    if (isLiveRoot()) TicketChat.resume();
  } catch (error) {
    console.error("[ticket-chat] could not start the passes a restart cut short", error);
  }
  const stops = [TicketDispatch, QaSweep, ParentSweep, StillSweep, TicketWorktrees].map(({ sweep }) => sweep.start());
  nitro.hooks.hook("close", () => {
    for (const stop of stops) stop();
  });
});
