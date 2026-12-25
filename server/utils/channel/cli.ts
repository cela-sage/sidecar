import z from "zod";
import type { CliConfirmed, CliGuested, CliTold } from "../../../shared/types/channel.ts";
import { TaskCaller } from "../workstream/caller.ts";
import type { TaskFile } from "../../../shared/types/workstream/state.ts";
import { TicketProposal } from "../ticket/proposal.ts";
import { Channels } from "./post.ts";
import type { Author } from "./reach.ts";
import { ChannelSync } from "./sync.ts";
import { ChannelText } from "./text.ts";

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
  json?: boolean;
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

const post = async ({ text, thread, broadcast, finished, options, ...asked }: PostAsked): Promise<CliTold> => {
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
  return { text: ChannelText.posted({ slug: file.slug, post: posted }) };
};

const react = async ({ post, emoji, remove, ...asked }: ReactAsked): Promise<CliTold> => {
  const { file, author } = opened(asked);
  const { slug } = file;
  const { changed, first } = await Channels.react({ given: slug, author, post, emoji, ...(remove ? { remove } : {}) });
  const text = ChannelText.reacted({
    slug,
    post,
    emoji,
    changed,
    ...(remove ? { remove } : {}),
    ...(first ? { first } : {}),
  });
  return { text };
};

const read = async ({ upto, fresh, json, ...asked }: ReadAsked): Promise<CliTold> => {
  const { file, author } = opened(asked);
  const taken = Channels.take({
    given: file.slug,
    reader: author,
    ...(upto ? { upto } : {}),
    ...(fresh ? { fresh } : {}),
  });
  if (json) return { text: JSON.stringify(taken, undefined, 2) };
  return { text: ChannelText.read({ taken, ...(fresh ? { fresh } : {}) }) };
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
