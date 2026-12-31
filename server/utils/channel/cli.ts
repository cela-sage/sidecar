import { partition } from "es-toolkit";
import z from "zod";
import type { CliConfirmed, CliGuested, CliTold } from "../../../shared/types/channel.ts";
import { TaskCaller } from "../workstream/caller.ts";
import type { Answer } from "../../../shared/types/question.ts";
import type { TaskFile } from "../../../shared/types/workstream/state.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { TicketProposal } from "../ticket/proposal.ts";
import { Channels } from "./index.ts";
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
  options?: Answer[];
}

export interface ReactAsked extends Asked {
  post: string;
  emoji: string;
  remove?: boolean;
}

export interface WithdrawAsked extends Asked {
  posts: string[];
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
    ...filled({ thread, broadcast, finished }),
    ...(options?.length ? { options } : {}),
  });
  return { text: ChannelText.posted({ slug: file.slug, post: posted }) };
};

const react = async ({ post, emoji, remove, ...asked }: ReactAsked): Promise<CliTold> => {
  const { file, author } = opened(asked);
  const { slug } = file;
  const { changed, first } = await Channels.react({ given: slug, author, post, emoji, ...filled({ remove }) });
  const text = ChannelText.reacted({
    slug,
    post,
    emoji,
    changed,
    ...filled({ remove, first }),
  });
  return { text };
};

const withdraw = ({ posts, ...asked }: WithdrawAsked): CliTold => {
  const { file, author } = opened(asked);
  const waited = new Map(posts.map((post) => [post, Channels.withdraw({ given: file.slug, author, post })]));
  const [gone, settled] = partition(posts, (post) => !!waited.get(post));
  return { text: ChannelText.withdrawn({ slug: file.slug, gone, settled }) };
};

const read = async ({ upto, fresh, json, ...asked }: ReadAsked): Promise<CliTold> => {
  const { file, author } = opened(asked);
  const taken = Channels.take({
    given: file.slug,
    reader: author,
    ...filled({ upto, fresh }),
  });
  if (json) return { text: JSON.stringify(taken, undefined, 2) };
  return { text: ChannelText.read({ taken, ...filled({ fresh }) }) };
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

export const ChannelCli = {
  Asked,
  confirm,
  invite: guest("invite"),
  post,
  react,
  read,
  uninvite: guest("uninvite"),
  withdraw,
};
