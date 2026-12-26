import { rmSync } from "node:fs";
import { ArtifactLists } from "../../../lib/artifact/list.ts";
import { Refusal } from "../../../lib/refusal.ts";
import type { Helper } from "../../../shared/types/helper.ts";
import { HelperJob } from "../../../shared/utils/helper.ts";
import { ChannelSync } from "../channel/sync.ts";
import { ProjectLeads } from "../project/lead.ts";
import { Moves } from "../conversation/list/move.ts";
import { transcriptOf } from "../conversation/list/transcripts.ts";
import { Background } from "../conversation/process/background.ts";
import { removeSession } from "../conversation/process/removal.ts";
import { LiveTurns } from "../conversation/turn/live.ts";
import { Seating } from "../team/seating.ts";
import { TaskCaller } from "../workstream/caller.ts";
import { HelperStore } from "./store.ts";

let sweeping: Promise<void> = Promise.resolve();

const remove = async ({ project, room }: Helper, key: string): Promise<void> => {
  const lead = ProjectLeads.lasting(project);
  if (lead) for (const page of ArtifactLists.entries(key)) ArtifactLists.record(page, lead.key);
  const transcripts = Moves.before(key).flatMap((one) => transcriptOf(one)?.path ?? []);
  await Background.stopScripts(key);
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

const leave = (id: string, event: "seen" | "dismissed"): Helper => {
  const helper = HelperStore.of(id);
  if (!helper) throw new Refusal(`no little one works on ${id}`, 2);
  const now = HelperStore.move(helper, { event });
  if (now !== helper) void sweep();
  return now;
};

/** The user has read the result, so the little one goes home and how it worked goes with it. */
const seen = (id: string): Helper => leave(id, "seen");

/** Sends a little one home whatever became of its job. */
const dismiss = (id: string): Helper => leave(id, "dismissed");

/** Chief of Staff or a Project Lead sends home one of its own. */
const dismissBy = (session: string, id: string): Helper => {
  const { seat, who } = TaskCaller.of(session);
  if (!HelperJob.splits(who)) throw new Refusal("only Chief of Staff and a Project Lead send a little one home", 2);
  if (HelperStore.of(id)?.project !== seat?.project) throw new Refusal(`none of your little ones works on ${id}`, 2);
  return dismiss(id);
};

export const HelperHome = { dismiss, dismissBy, seen, sweep };
