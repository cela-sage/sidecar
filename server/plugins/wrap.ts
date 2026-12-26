import { WrapUp } from "~~/server/utils/wrap";

export default defineNitroPlugin((nitro) => {
  nitro.hooks.hook("close", WrapUp.sweep.start());
});
