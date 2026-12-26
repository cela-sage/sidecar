import type { Role, TaskFile } from "../../../shared/types/workstream/state.ts";
import type { SplitRole } from "../../../shared/utils/helper.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { Workstreams } from "../../../shared/utils/workstream/name.ts";
import { ChannelStore } from "../channel/store.ts";
import { ChannelSync } from "../channel/sync.ts";
import { TaskFiles } from "../workstream/file.ts";

export interface RoomJoin {
  room: string;
  key: string;
  role: SplitRole | Extract<Role, "OA">;
  title: string;
}

const TITLE = "Long jobs";
const DESCRIPTION = "Every long job given to a little one, each in its own thread.";

/** Whose room it is: the lead of its project, or Chief of Staff where it is of none. */
const leadOf = (project?: string): Pick<RoomJoin, "role" | "title"> =>
  project ? { role: "PL", title: "Project Lead" } : { role: "EA", title: "Chief of Staff" };

/** The room of a project's lead, or of Chief of Staff where no project is named, opened with its first job. */
const of = (project?: string): TaskFile =>
  TaskFiles.all().find(({ task }) => Workstreams.isRoom(task) && task.project === project) ??
  TaskFiles.createRoom({
    slug: `${project ?? "chief-of-staff"}-long-jobs`,
    title: TITLE,
    description: DESCRIPTION,
    ...filled({ project }),
  });

const join = ({ room, ...member }: RoomJoin): void => {
  if (!ChannelSync.refold(room).joined.has(member.key)) ChannelStore.append(room, { kind: "join", ...member });
};

export const HelperRoom = { join, leadOf, of };
