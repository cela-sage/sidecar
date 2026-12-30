import { SidecarConfig } from "../../../lib/config.ts";
import type { LiveSession } from "../../../shared/types/conversation/status.ts";
import type { TaskFile } from "../../../shared/types/workstream/state.ts";
import { QuoteNotes, QuoteReactions } from "../../../shared/utils/quote/index.ts";
import { TicketKey } from "../../../shared/utils/ticket/key.ts";
import { ChannelNote } from "../../../shared/utils/channel/note.ts";
import { TicketOwner } from "../../../shared/utils/ticket/owner.ts";
import { TaskTool } from "../../../shared/utils/tool/index.ts";
import { Seated } from "../../../shared/utils/seated.ts";
import { liveSessions } from "../conversation/list/index.ts";
import { deliver } from "../conversation/reach/inbox.ts";
import { DELIVERY_WHY } from "../conversation/reach/why.ts";
import { Reactions } from "../conversation/turn/reactions.ts";
import { OwnPage } from "../artifact/own-page.ts";
import { Reach } from "../channel/reach.ts";

const namedIn = (text: string, sessions: LiveSession[]): LiveSession[] => {
  const members = sessions.flatMap(({ key, agent }) => (agent ? [{ key, name: agent.name }] : []));
  const { keys } = Reach.mentioned(text, { members, left: [], everyone: [], removed: [] });
  return sessions.filter((one) => keys.includes(one.key));
};

const noteOf = ({ slug, title }: TaskFile, text: string): string =>
  ChannelNote.format({
    words: `${SidecarConfig.userAtStart()} on the ticket ![${title}] (${slug}):${QuoteNotes.parse(text).notes.length ? "\n\n" : " "}${text}`,
    hints: [
      {
        label: `Answer on the ticket with the ${TaskTool.name} tool`,
        command: JSON.stringify({ do: "comment", slug, text: "<reply>" }),
      },
      {
        label: `Read what was said on it with the ${TaskTool.name} tool`,
        command: JSON.stringify({ do: "comments", slug }),
      },
    ],
  });

const tell = async (file: TaskFile, text: string): Promise<string[]> => {
  const key = TicketKey.keyOf(file.slug);
  const sessions = liveSessions();
  const named = namedIn(text, sessions);
  const owner = TicketOwner.of(file.task, sessions);
  const hearers = named.length ? named : [owner].filter((one) => !!one);
  const owed = Reactions.take(key);
  const note = noteOf(file, QuoteReactions.ahead(text, owed.notes));
  const told = await Promise.all(
    hearers.map(async (one) => ({
      name: Seated.nameOf(one),
      sent: await deliver({ key: one.key, text: note, slug: file.slug, fromPlugin: ChannelNote.HIS }),
    })),
  );
  if (told.some(({ sent }) => sent.delivered)) Reactions.heard(key, owed.to);
  else Reactions.dropped(key, owed);
  return told.flatMap(({ name, sent }) => (sent.delivered ? [] : [name]));
};

const tellReactions = async (file: TaskFile): Promise<void> => {
  const key = TicketKey.keyOf(file.slug);
  const owner = TicketOwner.of(file.task, liveSessions());
  if (!owner) return;
  const owed = Reactions.take(key);
  if (!owed.notes.length) return;
  const on = `on the ticket ![${file.title}] (${file.slug})`;
  const notes = owed.notes.map((one) => ({ ...one, source: `${one.source.replace(/:$/, "")} ${on}:` }));
  const said = { text: QuoteNotes.textOf(notes), slug: file.slug, fromPlugin: OwnPage.ORIGIN };
  const sent = await deliver({ key: owner.key, ...said });
  if (sent.delivered) Reactions.heard(key, owed.to);
  else Reactions.dropped(key, { ...owed, why: DELIVERY_WHY[sent.reason] });
};

const reacted = (file: TaskFile): void => {
  if (file.task.state === "backlog") return;
  Reactions.settled(TicketKey.keyOf(file.slug), () => tellReactions(file));
};

export const TicketReach = { reacted, tell };
