import { Follows } from "~~/server/utils/sessions/follows";

export default defineNitroPlugin((nitro) => {
  const timer = setInterval(() => {
    try {
      Follows.notice();
    } catch (error) {
      console.error("[move] could not read the processes", error);
    }
  }, 250);
  nitro.hooks.hook("close", () => clearInterval(timer));
});
