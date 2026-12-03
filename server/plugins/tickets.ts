import { isLiveRoot, sweepEvery } from "~~/lib/sidecar/paths.ts";
import { TicketDispatch } from "~~/server/utils/ticket/dispatch";
import { ParentSweep } from "~~/server/utils/ticket/parents";
import { QaSweep } from "~~/server/utils/ticket/qa";
import { TicketChat } from "~~/server/utils/ticket/chat";
import { TicketWorktrees } from "~~/server/utils/ticket/worktree";

const SWEEP_MS = 2000;

// Nitro waits out open streams before its close hook, while the restart has already ended every pass, so the signal itself marks the stop.
export default defineNitroPlugin((nitro) => {
  for (const signal of ["SIGTERM", "SIGINT"]) process.once(signal, TicketChat.stop);
  try {
    if (isLiveRoot()) TicketChat.resume();
  } catch (error) {
    console.error("[ticket-chat] could not start the passes a restart cut short", error);
  }
  const stop = sweepEvery(SWEEP_MS, () => {
    TicketDispatch.sweep().catch((error: unknown) =>
      console.error("[dispatch] could not sweep the todo tickets", error),
    );
    QaSweep.sweep().catch((error: unknown) => console.error("[qa] could not sweep the QA step", error));
    ParentSweep.sweep().catch((error: unknown) =>
      console.error("[parents] could not sweep the parents of subtasks", error),
    );
    TicketWorktrees.sweep().catch((error: unknown) =>
      console.error("[worktree] could not sweep the worktrees of tickets in review", error),
    );
  });
  nitro.hooks.hook("close", stop);
});
