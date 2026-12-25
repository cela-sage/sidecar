import { uniqBy } from "es-toolkit";
import z from "zod";
import { SidecarConfig } from "../../../lib/config.ts";
import { Refusal } from "../../../lib/refusal.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { OwnerAsks } from "../../../shared/utils/owner.ts";
import { andList } from "../../../shared/utils/text.ts";
import { Presences } from "../conversation/list/presence.ts";
import { holderOf } from "../conversation/process/removal.ts";
import { deliver } from "../conversation/reach/inbox.ts";
import { Owner } from "../owner.ts";
import { DismissTargets } from "../tasks/dismissal/targets.ts";
import { TaskCaller } from "../workstream/caller.ts";
import { SleeperBook } from "./book.ts";
import { SleeperFiles } from "./files.ts";

const Body = z.object({
  session: z.string(),
  targets: z.array(z.string().trim().min(1)).min(1),
  project: z.string().optional(),
  reason: z.string().trim().optional(),
});

export type CleanAsk = z.infer<typeof Body>;

export interface Cleaned {
  said: string;
}

interface Sleeper {
  key: string;
  label: string;
}

const demandAsleep = async ({ key, label }: Sleeper): Promise<void> => {
  if (Presences.ofKey(key) !== "offline") throw new Refusal(`${label} is awake, so nothing was deleted`, 2);
  for (const scratch of SleeperFiles.scratchOf(key)) {
    const pid = await holderOf(scratch);
    if (pid) throw new Refusal(`a program (pid ${pid}) still runs in ${label}'s files, so nothing was deleted`, 2);
  }
};

// Deleting takes minutes, in which one of them can wake.
const cleanAll = async (sleepers: Sleeper[]): Promise<string[]> => {
  const failed: string[] = [];
  for (const { key, label } of sleepers) {
    if (Presences.ofKey(key) !== "offline") {
      failed.push(`${label} woke up, so its files stay`);
      continue;
    }
    failed.push(...(await SleeperFiles.remove(key)).map((path) => `${path} could not be deleted`));
    SleeperBook.cleaned(key);
    console.info(`[sleeper] deleted the files of ${label} (${key})`);
  }
  return failed;
};

const cleanAndTell = async (sleepers: Sleeper[], asker?: string): Promise<void> => {
  const failed = await cleanAll(sleepers).catch((error: unknown) => {
    console.error("[sleeper] could not delete the files", error);
    return ["Sidecar's log says why the rest stays"];
  });
  if (asker && failed.length)
    await deliver({ key: asker, text: `Not every file is deleted:\n\n${failed.map((one) => `- ${one}`).join("\n")}` });
};

/** Deletes the files sleeping agents left, on the user's Touch ID, and keeps the agents, their chats and unsaved work. */
const run = async ({ session, targets, project, reason }: CleanAsk): Promise<Cleaned> => {
  const asker = DismissTargets.askerOf(session);
  if (asker.who !== "YOU" && asker.who !== "EA")
    throw new Refusal("only a project's Chief of Staff asks for its sleeping agents' files", 2);
  const { seat } = DismissTargets.seatOf(asker);
  const within = TaskCaller.projectOf({ caller: { who: asker.who, ...filled({ seat }) }, asked: project });
  const found = targets.map((one) => DismissTargets.resolve.agent(one, within));
  const sleepers = uniqBy(
    found.map(({ session: { key }, label }) => ({ key, label })),
    ({ key }) => key,
  );
  for (const one of sleepers) await demandAsleep(one);
  const kept = (await Promise.all(sleepers.map(({ key }) => SleeperFiles.unsaved(key)))).flat();
  const names = sleepers.map(({ label }) => label);
  if (asker.key) {
    const keys = sleepers.map(({ key }) => key).toSorted();
    await Owner.demand({
      reason: OwnerAsks.cleaned({
        actor: DismissTargets.actorOf(asker),
        names,
        bytes: SleeperBook.bytesOf(keys),
        ...filled({ why: reason }),
      }),
      held: `${asker.key}\nclean\n${keys.join()}`,
    });
    for (const one of sleepers) await demandAsleep(one);
  }
  void cleanAndTell(sleepers, asker.key);
  const stays = kept.map(({ path, what }) => `${path} (${what})`);
  return {
    said: [
      `${asker.key ? `${SidecarConfig.user()} approved it on Touch ID, and ` : ""}Sidecar is deleting the files of ${andList(names)}, which can take some minutes. The agents and their chats stay.`,
      ...(stays.length ? [`These stay too, since their work is saved nowhere else: ${andList(stays)}`] : []),
    ].join(" "),
  };
};

export const SleeperClean = { Body, run };
