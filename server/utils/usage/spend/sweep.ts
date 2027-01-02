import { Env } from "../../../../lib/env.ts";
import { Filler } from "../../conversation/row/filler.ts";
import { EventSweep } from "../../event/index.ts";
import { SpendCount } from "./count.ts";
import { SpendTranscripts } from "./transcripts.ts";

const run = async (): Promise<void> =>
  Filler.run({ files: await SpendTranscripts.unread(), read: SpendCount.count, script: "spend-filler.ts" });

export const SpendSweep = EventSweep.of({
  apartMs: Env.spend.apartMs,
  failure: "[spend] could not count what the conversations used",
  isAnyRoot: true,
  run,
  topics: ["conversation.changed"],
});
