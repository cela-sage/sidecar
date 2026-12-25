import { Search } from "~~/server/utils/search";
import { Env } from "~~/lib/env.ts";

// The first list and the app's reconnect come in the seconds after a restart, so the meaning index boots after them.
export default defineNitroPlugin((nitro) => {
  const timer = setTimeout(Search.start, Env.search.delayMs);
  nitro.hooks.hook("close", () => clearTimeout(timer));
});
