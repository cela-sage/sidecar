import { Examples } from "~~/server/utils/example";
import { Env } from "~~/lib/env.ts";

export default defineNitroPlugin((nitro) => {
  const timer = setTimeout(Examples.start, Env.search.delayMs);
  nitro.hooks.hook("close", () => clearTimeout(timer));
});
