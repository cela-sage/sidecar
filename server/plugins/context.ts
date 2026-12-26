import { Compaction } from "~~/server/utils/conversation/turn/compaction";
import { Efforts } from "~~/server/utils/team/efforts";

export default defineNitroPlugin((nitro) => {
  for (const { sweep } of [Compaction, Efforts]) nitro.hooks.hook("close", sweep.start());
});
