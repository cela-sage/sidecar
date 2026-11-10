import { TeamBoards } from "~~/server/utils/sessions/team-boards";

const SWEEP_MS = 2000;

export default defineNitroPlugin((nitro) => {
  const timer = setInterval(() => {
    try {
      TeamBoards.sweep();
    } catch (error) {
      console.error("[boards] could not sweep the team boards", error);
    }
  }, SWEEP_MS);
  nitro.hooks.hook("close", () => clearInterval(timer));
});
