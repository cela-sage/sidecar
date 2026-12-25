import { rmSync } from "node:fs";
import { ArtifactLists } from "../../../lib/artifact/list.ts";
import { Refusal } from "../../../lib/refusal.ts";
import type { Helper } from "../../../shared/types/helper.ts";
import { HelperJob } from "../../../shared/utils/helper.ts";
import { ChannelSync } from "../channel/sync.ts";
import { ChiefOfStaff } from "../chief.ts";
import { Moves } from "../conversation/list/move.ts";
import { transcriptOf } from "../conversation/list/transcripts.ts";
import { removeSession } from "../conversation/process/removal.ts";
import { LiveTurns } from "../conversation/turn/live.ts";
import { Seating } from "../team/seating.ts";
import { HelperStore } from "./store.ts";

let sweeping: Promise<void> = Promise.resolve();

const remove = async ({ project, room }: Helper, key: string): Promise<void> => {
  const chief = ChiefOfStaff.lasting(project);
  if (chief) for (const page of ArtifactLists.entries(key)) ArtifactLists.record(page, chief.key);
  const transcripts = Moves.before(key).flatMap((one) => transcriptOf(one)?.path ?? []);
  const { refused } = await removeSession(key);
  if (refused) throw new Error(refused);
  for (const path of transcripts) {
    rmSync(path, { force: true });
    rmSync(path.replace(/\.jsonl$/, ""), { recursive: true, force: true });
  }
  LiveTurns.forget(key);
  Seating.unsit(key);
  ChannelSync.changed(room);
};

const swept = async (earlier: Promise<void>): Promise<void> => {
  await earlier;
  for (const helper of HelperStore.all())
    for (const key of HelperJob.goneOf(helper).filter((one) => Seating.of(one)))
      await remove(helper, key).catch((error: unknown) =>
        console.error(`[helper] ${key} went home and its conversation stays for now`, error),
      );
};

/** Deletes the conversation of every little one that is home. One that would not go is still seated, so the next sweep takes it. */
const sweep = (): Promise<void> => (sweeping = swept(sweeping));

/** The user has read the result, so the little one goes home and how it worked goes with it. */
const seen = (id: string): Helper => {
  const helper = HelperStore.of(id);
  if (!helper) throw new Refusal(`no little one works on ${id}`, 2);
  const phase = HelperJob.next(helper.phase, "seen");
  if (phase === helper.phase) return helper;
  const now = HelperStore.put({ ...helper, phase });
  void sweep();
  return now;
};

export const HelperHome = { seen, sweep };
