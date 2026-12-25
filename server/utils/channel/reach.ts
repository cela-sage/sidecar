import { uniq, uniqBy } from "es-toolkit";
import { Refusal } from "../../../lib/refusal.ts";
import type { ChannelMember, ChannelPost } from "../../../shared/types/channel.ts";
import type { Who } from "../../../shared/types/workstream/state.ts";
import { ChannelNote } from "../../../shared/utils/channel/note.ts";
import { ChannelTool } from "../../../shared/utils/channel/tool.ts";
import { Handles } from "../../../shared/utils/handles.ts";
import { Hearer } from "../../../shared/utils/hearer.ts";
import { does } from "../../../shared/utils/text.ts";
import { Moves } from "../conversation/list/move.ts";
import { isKey } from "../conversation/list/paths.ts";
import type { PostMentions } from "./store.ts";
import { SidecarConfig } from "../../../lib/config.ts";

export interface Author {
  by: string;
  who: Who;
}

export interface Named {
  key: string;
  name?: string;
  project?: string;
}

export interface Roster {
  members: Named[];
  left: Named[];
  everyone: Named[];
  removed: Named[];
}

export interface AimInput {
  slug: string;
  author: Author;
  text: string;
  members: ChannelMember[];
  left: Named[];
  everyone: Named[];
  removed: Named[];
  thread: ChannelPost[];
  isDomain: boolean;
  archived: boolean;
  isConversation: (key: string) => boolean;
  seatOf: (key: string) => string | undefined;
}

export interface Speaker {
  by: string;
  name?: string;
}

export interface Ambiguous {
  word: string;
  named: Named[];
}

export interface Mentioned {
  keys: string[];
  all: boolean;
  user: boolean;
  ambiguous: Ambiguous[];
  unknown: string[];
}

export type NoteKind = "member" | "outside" | "answer";

export interface NoteInput {
  kind: NoteKind;
  slug: string;
  speaker: string;
  handle?: string;
  text: string;
  post: string;
  thread: string;
}

// A removed agent gives its name back, so a live namesake outranks the channel's removed one, which an @ reaches only when nobody alive holds the name.
const resolve = (word: string, { members, left, everyone, removed }: Roster): Named[] => {
  const lower = word.toLowerCase();
  if (isKey(lower)) return [{ key: Moves.latest(lower) }];
  const named = (list: Named[]): Named[] =>
    uniqBy(
      list.filter((one) => one.name?.toLowerCase() === lower),
      ({ key }) => key,
    );
  return [members, everyone, left, removed].map(named).find((found) => found.length) ?? [];
};

const mentioned = (text: string, roster: Roster): Mentioned => {
  const words = Handles.of(text).map((one) => one.word.toLowerCase());
  const resolved = words
    .filter((word) => word !== Handles.ALL && word !== Handles.USER)
    .map((word) => ({ word, named: resolve(word, roster) }));
  return {
    keys: uniq(resolved.flatMap(({ named }) => (named.length === 1 ? named.map((one) => one.key) : []))),
    all: words.includes(Handles.ALL),
    user: words.includes(Handles.USER),
    ambiguous: resolved.filter(({ named }) => named.length > 1),
    unknown: uniq(resolved.filter(({ named }) => !named.length).map(({ word }) => word)),
  };
};

const listed = (keys: string[]): string => keys.map((key) => `\`${key}\``).join(", ");

const either = ({ word, named }: Ambiguous): string => {
  const who = named
    .toSorted((a, b) => (a.project ?? "").localeCompare(b.project ?? "") || a.key.localeCompare(b.key))
    .map(({ key, name, project }) => `${name ?? word} \`${key}\`${project ? ` in ${project}` : ""}`);
  return `@${word} names ${new Intl.ListFormat("en").format(who)}`;
};

const isPrivileged = ({ who }: Author): boolean => who === "YOU" || who === "EA";

interface AsideInput {
  slug: string;
  outside: string[];
  seatOf: (key: string) => string | undefined;
}

const aside = ({ slug, outside, seatOf }: AsideInput): string => {
  const relays = uniq(outside.flatMap((key) => seatOf(key) ?? [])).map(
    (domain) => `sidecar relay --domain ${domain} "<text>"`,
  );
  const relay = relays.length ? `, so ask a lead of another domain with ${relays.join(" or ")}` : "";
  return `${listed(outside)} not in #${slug}, and an agent can @ only the channel's members${relay}`;
};

// An @name wakes its member, but @all reaches online members only: after Stop all agents it would restart the channel. The user's words with no @ go to one agent, so a post of theirs always has someone to answer it.
const aim = (input: AimInput): PostMentions => {
  const { slug, author, text, members, left, everyone, removed, thread, isDomain, archived } = input;
  const { isConversation, seatOf } = input;
  if (archived) throw new Refusal(`#${slug} is archived, so its channel is read only`, 2);
  if (!text.trim()) throw new Refusal("a post needs words", 2);
  const inside = new Set(members.map((one) => one.key));
  const isAsked = thread.some((one) => one.reach.outside.some((read) => read.key === author.by));
  if (!isPrivileged(author) && !inside.has(author.by) && !isAsked)
    throw new Refusal(`you are not in #${slug}, so you cannot post there`, 2);
  const roster = { members: members.map(({ key, agent }) => ({ key, name: agent?.name })), left, everyone, removed };
  const { keys, all, user, ambiguous, unknown } = mentioned(text, roster);
  const gone = removed.filter((one) => keys.includes(one.key));
  if (gone.length) {
    const names = gone.map((one) => `@${one.name ?? one.key}`).join(", ");
    throw new Refusal(`${names} ${does(gone.length, "was")} removed, so an @ cannot reach it anymore`, 2);
  }
  if (unknown.length) {
    const crew = members.map(({ key, agent }) => agent?.name ?? key).join(", ");
    throw new Refusal(
      `@${unknown.join(", @")} matches no one in #${slug} (${crew}). @${Handles.USER} raises it to ${SidecarConfig.user()}, and a mention you mean as a word goes in backticks`,
      2,
    );
  }
  if (ambiguous.length)
    throw new Refusal(`${ambiguous.map(either).join("; ")}, outside #${slug}, so @ the key of the one you mean`, 2);
  const others = keys.filter((key) => key !== author.by);
  const outside = others.filter((key) => !inside.has(key));
  if (outside.length && !isPrivileged(author)) throw new Refusal(aside({ slug, outside, seatOf }), 2);
  const strangers = outside.filter((key) => !isConversation(key));
  if (strangers.length) throw new Refusal(`no conversation ${listed(strangers)}`, 2);
  const online = all
    ? members.filter((one) => one.presence === "online" && one.key !== author.by).map((one) => one.key)
    : [];
  const isOpen = author.who === "YOU" && !others.length && !all;
  const hearer = isOpen ? Hearer.of({ isDomain, members, thread }) : undefined;
  return {
    keys: uniq([...others.filter((key) => inside.has(key)), ...online, ...(hearer ? [hearer] : [])]),
    outside,
    ...(all ? { all: true as const } : {}),
    ...(user && author.who !== "YOU" ? { user: true as const } : {}),
  };
};

const speakerOf = ({ by }: Speaker): string => (by === "YOU" ? SidecarConfig.user() : `\`${by}\``);

const OPENERS: Record<NoteKind, (input: NoteInput) => string> = {
  member: ({ speaker, slug }) => `${speaker} in #${slug}:`,
  outside: ({ speaker, slug }) => `${speaker} mentioned you in #${slug}, a channel you are not in:`,
  answer: ({ slug }) => `${SidecarConfig.userAtStart()} answered your @${Handles.USER} in #${slug}:`,
};

// A reply with no @ notifies no one, so the hint names the agent that asked.
const note = (input: NoteInput): string => {
  const { kind, slug, handle, text, post, thread } = input;
  const reply = {
    label: `Answer in its thread with the ${ChannelTool.POST.NAME} tool`,
    command: JSON.stringify({ channel: slug, thread, text: handle ? `@${handle} <reply>` : "<reply>" }),
  };
  const read =
    kind === "outside"
      ? {
          label: `You get one read of the channel up to this message with the ${ChannelTool.READ.NAME} tool`,
          command: JSON.stringify({ channel: slug, upto: post }),
        }
      : {
          label: `Read what is new there with the ${ChannelTool.READ.NAME} tool`,
          command: JSON.stringify({ channel: slug }),
        };
  return ChannelNote.format({ words: `${OPENERS[kind](input)} ${text}`, hints: [reply, read] });
};

export const Reach = { aim, isPrivileged, mentioned, note, resolve, speakerOf };
