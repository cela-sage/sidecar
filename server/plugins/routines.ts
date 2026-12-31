import { Routines } from "~~/server/utils/routine";

export default defineNitroPlugin((nitro) => {
  nitro.hooks.hook("close", Routines.sweep.start());
});
