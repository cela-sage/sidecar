import type { AgentRenamed } from "../../../shared/types/conversation/status.ts";
import { SidecarConfig } from "../../../lib/config.ts";
import { Faces, type RenameInput } from "../conversation/list/avatar.ts";
import { deliver } from "../conversation/reach/inbox.ts";

/** Gives an agent its new name and has it told with the next message it reads, since a chat it is in calls it by both. */
export const renamePerson = ({ key, name }: RenameInput): AgentRenamed => {
  const was = Faces.nameOf(key);
  const agent = Faces.rename({ key, name });
  if (was !== name) {
    const text = `${SidecarConfig.userAtStart()} renamed you from ${was} to ${name}, so an @${name} is for you.`;
    void deliver({ key, text: JSON.stringify({ do: "tell", text }), canWake: false }).catch((error: unknown) =>
      console.error(`[person] ${key} was not told its new name`, error),
    );
  }
  return { key, agent };
};
