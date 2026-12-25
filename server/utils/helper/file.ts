import { isInside } from "../../../lib/file.ts";
import { Projects } from "../../../lib/project/store.ts";
import { Sidecar } from "../../../lib/sidecar/paths.ts";
import type { MessageAttachment } from "../../../shared/types/conversation/turn/message.ts";
import type { Helper } from "../../../shared/types/helper.ts";
import { Uploads } from "../attachment/upload.ts";

const isLasting = (path: string, { project }: Helper): boolean =>
  [...(Projects.find(project)?.folders ?? []), Sidecar.artifacts(), Sidecar.uploads()].some((folder) =>
    isInside(folder, path),
  );

// Its own folders go when it goes home, so a file it sends from one is copied beside the room's other files.
const keep = async (helper: Helper, one: MessageAttachment): Promise<MessageAttachment> => {
  if (one.kind !== "file" || isLasting(one.path, helper)) return one;
  const { path } = await Uploads.copyTo({ slug: helper.room, source: one.path });
  return { ...one, path };
};

const kept = (helper: Helper, attached: MessageAttachment[]): Promise<MessageAttachment[]> =>
  Promise.all(attached.map((one) => keep(helper, one)));

export const HelperFiles = { kept };
