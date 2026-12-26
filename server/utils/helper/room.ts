import type { Project, Role, TaskFile } from "../../../shared/types/workstream/state.ts";
import { Workstreams } from "../../../shared/utils/workstream/name.ts";
import { ChannelStore } from "../channel/store.ts";
import { ChannelSync } from "../channel/sync.ts";
import { TaskFiles } from "../workstream/file.ts";

export interface RoomJoin {
  room: string;
  key: string;
  role: Extract<Role, "PL" | "OA">;
  title: string;
}

const TITLE = "Long jobs";
const DESCRIPTION = "Every long job the Project Lead gave a little one, each in its own thread.";

/** The project's room, opened with its first job. */
const of = ({ key }: Project): TaskFile =>
  TaskFiles.all().find(({ task }) => Workstreams.isRoom(task) && task.project === key) ??
  TaskFiles.createRoom({ slug: `${key}-long-jobs`, title: TITLE, description: DESCRIPTION, project: key });

const join = ({ room, ...member }: RoomJoin): void => {
  if (!ChannelSync.refold(room).joined.has(member.key)) ChannelStore.append(room, { kind: "join", ...member });
};

export const HelperRoom = { join, of };
