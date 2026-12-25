import type { BoardStatus, TeamBoard } from "../../../shared/types/board.ts";
import * as Events from "../../db/events.ts";
import { ChannelStore } from "../channel/store.ts";
import { ChannelSync } from "../channel/sync.ts";
import { Compaction, type After } from "../conversation/turn/compaction.ts";
import { Faces } from "../conversation/list/avatar.ts";
import { liveSessions } from "../conversation/list/index.ts";
import { Lifecycle } from "../conversation/process/lifecycle.ts";
import { Efforts } from "../team/efforts.ts";
import { Seats } from "../team/seats.ts";
import { TeamBoards } from "../team/board.ts";
import { TaskHistory } from "../workstream/history.ts";
import { TaskLane } from "../workstream/lane.ts";

interface Seen {
  status: BoardStatus;
  owner?: string;
}

const boards = new Map<string, Map<string, Seen>>();
const finished = new Set<string>();
let offset: number | undefined;

const offlineFrom =
  (slug: string, lead: string): After =>
  async (key) => {
    const { refused } = await ChannelSync.settled({
      keys: [key],
      act: async (one) => void (await Lifecycle.kill(one)),
      record: (ended) => {
        ChannelStore.append(slug, { kind: "offline", keys: ended, by: lead });
        TaskHistory.append(slug, {
          at: new Date().toISOString(),
          who: "AL",
          from: Faces.nameOf(lead),
          kind: "offline",
          name: Faces.nameOf(key),
        });
      },
    });
    for (const { key: one, reason } of refused) console.error(`[context] ${one} stayed online: ${reason}`);
    ChannelSync.changed(slug);
  };

const clearTeam = async (slug: string, lead: string): Promise<void> => {
  const crew = TaskLane.leadsOf(liveSessions(), slug);
  for (const { key } of crew) {
    finished.delete(key);
    Compaction.clear(key, offlineFrom(slug, lead));
  }
};

const seenOf = ({ tasks }: TeamBoard): Map<string, Seen> =>
  new Map(tasks.map(({ id, status, owner }) => [id, { status, ...(owner ? { owner } : {}) }]));

const moved = (slug: string): void => {
  const board = TeamBoards.of(slug);
  const { lead, tasks } = board;
  if (!lead) return;
  const was = boards.get(slug);
  boards.set(slug, seenOf(board));
  if (!was) return;
  for (const { id, status, owner } of tasks) {
    if (!owner || Seats.of(owner) !== "IC") continue;
    const before = was.get(id);
    if (status === "completed" && before?.status !== "completed") {
      finished.add(owner);
      Efforts.end(owner);
      Compaction.retire(owner, offlineFrom(slug, lead));
    } else if (status !== "completed" && before?.owner !== owner && finished.delete(owner)) Compaction.next(owner);
  }
  const isMilestone = !!tasks.length && tasks.every((one) => one.status === "completed");
  if (isMilestone && [...was.values()].some((one) => one.status !== "completed"))
    Compaction.after(lead, () => clearTeam(slug, lead));
};

const sweep = async (): Promise<void> => {
  const since = (offset ??= Events.end());
  const slice = Events.read(since, ["board.changed"]);
  offset = slice.offset;
  for (const slug of new Set(slice.events.flatMap((one) => (one.topic === "board.changed" ? [one.data.slug] : []))))
    moved(slug);
  await Efforts.sweep();
  await Compaction.sweep();
};

export const TeamContext = { sweep };
