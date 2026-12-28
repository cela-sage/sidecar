import { Compaction } from "~~/server/utils/conversation/turn/compaction";
import { Efforts } from "~~/server/utils/team/efforts";

export default defineNitroPlugin((nitro) => {
  for (const { start } of [Compaction, Efforts.sweep]) nitro.hooks.hook("close", start());
});
