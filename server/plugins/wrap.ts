import { WrapUp } from "~~/server/utils/wrap";

export default defineNitroPlugin((nitro) => {
  for (const sweep of [WrapUp.lost, WrapUp.sweep]) nitro.hooks.hook("close", sweep.start());
});
