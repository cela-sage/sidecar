import z from "zod";
import type { CliConfirmed, CliGuested, CliPosted, CliRead, CliReacted } from "../../../shared/types/channel.ts";
import { Plain } from "../../../shared/utils/plain.ts";
import { Faces } from "../conversation/list/avatar.ts";
import { TaskCaller } from "../workstream/caller.ts";
import type { TaskFile } from "../../../shared/types/workstream/state.ts";
import { TaskNotice } from "../workstream/notice.ts";
import { TicketProposal } from "../ticket/proposal.ts";
import { Channels } from "./post.ts";
import type { Author } from "./reach.ts";
import { ChannelSync } from "./sync.ts";

const Asked = z.object({ given: z.string().min(1), session: z.string() });

export type Asked = z.infer<typeof Asked>;

export interface PostAsked extends Asked {
  text: string;
  thread?: string;
  broadcast?: boolean;
  finished?: boolean;
  options?: string[];
}

export interface ReactAsked extends Asked {
  post: string;
  emoji: string;
  remove?: boolean;
}

export interface ReadAsked extends Asked {
  upto?: string;
  fresh?: boolean;
}

export interface GuestAsked extends Asked {
  named: string;
}

interface Opened {
  file: TaskFile;
  author: Author;
}

const opened = ({ given, session }: Asked): Opened => ({
  file: ChannelSync.open(given, session || undefined),
  author: TaskCaller.author(session),
});

const names = (): Record<string, string> => Object.fromEntries([...Faces.all()].map(([key, { name }]) => [key, name]));

const post = async ({ text, thread, broadcast, finished, options, ...asked }: PostAsked): Promise<CliPosted> => {
  const { file, author } = opened(asked);
  TicketProposal.demandTicket({ author, text });
  const posted = await Channels.post({
    given: file.slug,
    author,
    text,
    ...(thread ? { thread } : {}),
    ...(broadcast ? { broadcast } : {}),
    ...(finished ? { finished } : {}),
    ...(options?.length ? { options } : {}),
  });
  if (posted.reach.boss)
    TaskNotice.raise({ title: `#${file.slug}`, subtitle: "@boss: it needs you", text: Plain.of(posted.text) });
  return { slug: file.slug, post: posted, names: names() };
};

const react = async ({ post: id, emoji, remove, ...asked }: ReactAsked): Promise<CliReacted> => {
  const { file, author } = opened(asked);
  const { changed, first } = await Channels.react({
    given: file.slug,
    author,
    post: id,
    emoji,
    ...(remove ? { remove } : {}),
  });
  return { slug: file.slug, changed, ...(first ? { first } : {}), names: names() };
};

const read = async ({ upto, fresh, ...asked }: ReadAsked): Promise<CliRead> => {
  const { file, author } = opened(asked);
  const taken = Channels.take({
    given: file.slug,
    reader: author,
    ...(upto ? { upto } : {}),
    ...(fresh ? { fresh } : {}),
  });
  return { taken, names: names() };
};

const guest =
  (verb: "invite" | "uninvite") =>
  async ({ named, ...asked }: GuestAsked): Promise<CliGuested> => {
    const { file, author } = opened(asked);
    const key = Channels.keyOf({ given: file.slug, named });
    return { ...(await Channels[verb]({ given: file.slug, key, author })), slug: file.slug };
  };

const confirm = async ({ named, ...asked }: GuestAsked): Promise<CliConfirmed> => {
  const { file, author } = opened(asked);
  const key = Channels.keyOf({ given: file.slug, named });
  return { slug: file.slug, confirmed: await Channels.confirm({ given: file.slug, key, author }) };
};

export const ChannelCli = { Asked, confirm, invite: guest("invite"), post, react, read, uninvite: guest("uninvite") };
