import { TicketDispatch } from "~~/server/utils/ticket/dispatch";
import { ParentSweep } from "~~/server/utils/ticket/parents";
import { QaSweep } from "~~/server/utils/ticket/qa";
import { TicketWorktrees } from "~~/server/utils/ticket/worktree";

const SWEEP_MS = 2000;

export default defineNitroPlugin((nitro) => {
  const timer = setInterval(() => {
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
  }, SWEEP_MS);
  nitro.hooks.hook("close", () => clearInterval(timer));
});
