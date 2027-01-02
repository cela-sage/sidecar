import { Compaction } from "~~/server/utils/conversation/compact/compaction";
import { QuietSleep } from "~~/server/utils/conversation/sleep/sweep";
import { Efforts } from "~~/server/utils/team/efforts";

export default defineNitroPlugin((nitro) => {
  for (const { start } of [Compaction, QuietSleep, Efforts.sweep]) nitro.hooks.hook("close", start());
});
