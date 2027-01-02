import { Env } from "../../../../lib/env.ts";
import { Filler } from "../../conversation/row/filler.ts";
import { EventSweep } from "../../event/index.ts";
import { MakerReads } from "./read.ts";

const run = async (): Promise<void> =>
  Filler.run({ files: await MakerReads.unread(), read: MakerReads.read, script: "maker-filler.ts" });

export const MakerSweep = EventSweep.of({
  apartMs: Env.maker.apartMs,
  failure: "[git] could not note who made the new commits",
  isAnyRoot: true,
  run,
  topics: ["conversation.changed"],
});
