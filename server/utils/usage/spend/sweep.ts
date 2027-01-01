import { sumBy } from "es-toolkit";
import { Env } from "../../../../lib/env.ts";
import { EventSweep } from "../../event/index.ts";
import { SpendCount } from "./count.ts";
import { SpendFiller } from "./filler.ts";
import { SpendTranscripts } from "./transcripts.ts";

// Reading more than this leaves the process that did it bigger for good, which the first fill always would.
const MOST_HERE_BYTES = 16 * 1024 * 1024;

const run = async (): Promise<void> => {
  const unread = await SpendTranscripts.unread();
  const bytes = sumBy(unread, ({ read, size }) => size - read.offset);
  await (bytes > MOST_HERE_BYTES ? SpendFiller.run() : SpendCount.count(unread));
};

export const SpendSweep = EventSweep.of({
  apartMs: Env.spend.apartMs,
  failure: "[spend] could not count what the conversations used",
  isAnyRoot: true,
  run,
  topics: ["conversation.changed"],
});
