import { TicketCosts } from "~~/server/utils/usage/ticket/count";

export default defineNitroPlugin((nitro) => {
  nitro.hooks.hook("close", TicketCosts.sweep.start());
});
