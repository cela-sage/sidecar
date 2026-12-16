import { Notebooks } from "~~/server/utils/notebook";
import { Watched } from "~~/server/utils/file/watch";

export default defineNitroPlugin((nitro) => {
  nitro.hooks.hook("close", async () => {
    await Promise.all([Notebooks.runs.stopAll(), Watched.close()]);
  });
});
