import z from "zod";
import { Search } from "~~/server/utils/search";

// The first list and the app's reconnect come in the seconds after a restart, so the meaning index boots after them.
export default defineNitroPlugin((nitro) => {
  const delayMs = z.coerce.number().nonnegative().catch(30_000).parse(process.env.SIDECAR_SEARCH_DELAY_MS);
  const timer = setTimeout(Search.start, delayMs);
  nitro.hooks.hook("close", () => clearTimeout(timer));
});
