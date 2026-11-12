import { TicketDispatch } from "~~/server/utils/ticket/dispatch";

const SWEEP_MS = 2000;

export default defineNitroPlugin((nitro) => {
  const timer = setInterval(() => {
    TicketDispatch.sweep().catch((error: unknown) =>
      console.error("[dispatch] could not sweep the todo tickets", error),
    );
  }, SWEEP_MS);
  nitro.hooks.hook("close", () => clearInterval(timer));
});
