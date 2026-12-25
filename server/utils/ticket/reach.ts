import { SidecarConfig } from "../../../lib/config.ts";
import type { LiveSession } from "../../../shared/types/conversation/status.ts";
import type { TaskFile } from "../../../shared/types/workstream/state.ts";
import { ChannelNote } from "../../../shared/utils/channel/note.ts";
import { TicketOwner } from "../../../shared/utils/ticket/owner.ts";
import { Seated } from "../../../shared/utils/seated.ts";
import { liveSessions } from "../conversation/list/index.ts";
import { deliver } from "../conversation/reach/inbox.ts";
import { Reach } from "../channel/reach.ts";

const namedIn = (text: string, sessions: LiveSession[]): LiveSession[] => {
  const members = sessions.flatMap(({ key, agent }) => (agent ? [{ key, name: agent.name }] : []));
  const { keys } = Reach.mentioned(text, { members, left: [], everyone: [], removed: [] });
  return sessions.filter((one) => keys.includes(one.key));
};

const noteOf = ({ slug, title }: TaskFile, text: string): string =>
  ChannelNote.format({
    words: `${SidecarConfig.userAtStart()} on the ticket ![${title}] (${slug}): ${text}`,
    hints: [
      { label: "Answer on the ticket", command: `sidecar task ${slug} comment "<reply>"` },
      { label: "Read what was said on it", command: `sidecar task ${slug} comment` },
    ],
  });

/** Takes what the user said on a ticket to whoever they named, or else to its owner, and hands back who did not hear it. */
const tell = async (file: TaskFile, text: string): Promise<string[]> => {
  const sessions = liveSessions({ scope: "seated" });
  const named = namedIn(text, sessions);
  const owner = TicketOwner.of(file.task, sessions);
  const hearers = named.length ? named : [owner].filter((one) => !!one);
  const told = await Promise.all(
    hearers.map(async (one) => ({
      name: Seated.nameOf(one),
      sent: await deliver({ key: one.key, text: noteOf(file, text), slug: file.slug, fromPlugin: ChannelNote.HIS }),
    })),
  );
  return told.flatMap(({ name, sent }) => (sent.delivered ? [] : [name]));
};

export const TicketReach = { tell };
