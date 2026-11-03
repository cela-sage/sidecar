import { Refusal } from "../lib/sidecar/refusal.ts";
import { Resolve } from "../lib/sidecar/resolve.ts";
import type { ChannelLine, ChannelPost, ChannelReaction } from "../shared/types/channel.ts";
import type { AgentFace } from "../shared/types/session.ts";
import { Emoji } from "../shared/utils/emoji.ts";
import { Plain } from "../shared/utils/plain.ts";
import { Channels, type Taken } from "../server/utils/channels/index.ts";
import type { Author } from "../server/utils/channels/reach.ts";
import { Faces } from "../server/utils/sessions/faces.ts";
import { TaskCaller } from "../server/utils/tasks/caller.ts";
import { TaskNotice } from "../server/utils/tasks/notice.ts";
import { clock } from "./clock.ts";

export interface ChannelRun {
  slug: string;
  words: string[];
  values: { thread?: string; upto?: string; new?: boolean; json?: boolean; broadcast?: boolean; remove?: boolean };
  address: string;
}

const REACTION_QUOTE = 100;

type Line<K extends ChannelLine["kind"]> = Extract<ChannelLine, { kind: K }>;

const authorOf = (): Author => {
  const { who, key } = TaskCaller.of(process.env.CLAUDE_CODE_SESSION_ID);
  return { by: who === "YOU" || !key ? "YOU" : key, who };
};

const reached = ({ id, reach }: ChannelPost, slug: string): string => {
  const faces = Faces.all();
  const names = (list: string[]): string => list.map((key) => faces.get(key)?.name ?? `\`${key}\``).join(", ");
  const asleep = new Set(reach.asleep);
  const split = (keys: string[]): { slept: string[]; awake: string[] } => ({
    slept: keys.filter((key) => asleep.has(key)),
    awake: keys.filter((key) => !asleep.has(key)),
  });
  const { slept: woke, awake: notified } = split(reach.notified);
  const { slept: stuck, awake: lost } = split(reach.missed);
  const said = [
    ...(notified.length ? [`notified ${names(notified)}`] : []),
    ...(woke.length ? [`woke ${names(woke)} from offline and delivered it`] : []),
    ...(stuck.length ? [`could not wake ${names(stuck)} from offline, so it never got the note`] : []),
    ...(lost.length ? [`could not reach ${names(lost)}`] : []),
    ...(reach.repeated.length
      ? [
          `Claude Code dropped it for ${names(reach.repeated)} as a repeat of the last message you sent there, so change the words and post it again`,
        ]
      : []),
    ...(reach.outside.length
      ? [`${names(reach.outside.map((one) => one.key))} outside the channel gets one read`]
      : []),
    ...(reach.boss ? ["raised it to the user, who answers in its thread"] : []),
  ];
  return `posted ${id} in #${slug}, ${said.length ? said.join("; ") : "and it notified no one, since it has no @"}`;
};

const nameOf = (given: string): string => Resolve.slug(Resolve.path(given));

const post = async ({ slug: given, words, values, address }: ChannelRun): Promise<number> => {
  const slug = nameOf(given);
  const posted = await Channels.post({
    given,
    author: authorOf(),
    text: words.join(" "),
    ...(values.thread ? { thread: values.thread } : {}),
    ...(values.broadcast ? { broadcast: true } : {}),
  });
  if (posted.reach.boss)
    await TaskNotice.raise({
      address,
      notice: { title: `#${slug}`, subtitle: "@boss: it needs you", text: Plain.of(posted.text) },
    });
  console.log(reached(posted, slug));
  return 0;
};

const reactedWith = (reactions: ChannelReaction[] | undefined, who: (key: string) => string): string =>
  reactions?.length ? `  [${reactions.map(({ emoji, by }) => `${emoji} ${by.map(who).join(", ")}`).join(" · ")}]` : "";

const LINES: { [K in ChannelLine["kind"]]: (line: Line<K>, who: (key: string) => string) => string } = {
  post: ({ id, by, text, thread, broadcast, reach, answered, reactions }, who) => {
    const raised = reach.boss ? (answered ? "  (@boss, answered)" : "  (@boss, waits on the user)") : "";
    const loud = broadcast ? "  (also sent to the channel)" : "";
    return `${thread ? "  ↳ " : ""}${id}  ${who(by)}: ${text}${raised}${loud}${reactedWith(reactions, who)}`;
  },
  join: ({ key, by }, who) => `·  ${who(key)} joined${by ? `, spawned by ${who(by)}` : ""}`,
  invite: ({ key, by }, who) => `·  ${who(key)} joined as a guest${by ? `, invited by ${who(by)}` : ""}`,
  uninvite: ({ key, by }, who) =>
    `·  ${who(key)} left${by ? `, uninvited by ${who(by)}` : ""}, so an @ no longer reaches it`,
  offline: ({ keys, by }, who) =>
    `·  ${keys.map(who).join(", ")} ${by ? `taken offline by ${who(by)}` : "went offline"}`,
  online: ({ keys, by }, who) => `·  ${keys.map(who).join(", ")} back online${by ? `, resumed by ${who(by)}` : ""}`,
  removed: ({ keys }, who) => `·  ${keys.map(who).join(", ")} left the channel, so an @ no longer reaches it`,
  clear: ({ key, by }, who) =>
    `·  ${who(key)}'s context cleared${by ? ` by ${who(by)}` : ""}, so it remembers nothing from before`,
  branch: ({ key }, who) => `·  ${who(key)} branched, and it keeps what it knew`,
  move: ({ key }, who) => `·  ${who(key)} moved to another conversation, and it keeps its name`,
  archive: ({ by }, who) => `·  archived${by ? ` by ${who(by)}` : ""}, so the channel is read only`,
  restore: ({ by }, who) => `·  restored${by ? ` by ${who(by)}` : ""}`,
};

const lineOf = <K extends ChannelLine["kind"]>(kind: K, line: Line<K>, who: (key: string) => string): string =>
  `  ${clock(line.at).padEnd(13)} ${LINES[kind](line, who)}`;

const whoOf =
  ({ members, removed }: Taken, faces: Map<string, AgentFace>) =>
  (key: string): string => {
    if (key === "YOU") return "the user";
    const gone = removed.find((one) => one.key === key);
    const role = (members.find((one) => one.key === key) ?? gone)?.role;
    if (role === "EA") return "the Assistant";
    return [faces.get(key)?.name ?? key, role, gone ? "(removed)" : ""].filter(Boolean).join(" ");
  };

const guest =
  (verb: "invite" | "uninvite") =>
  async ({ slug: given, words }: ChannelRun): Promise<number> => {
    const [named = ""] = words;
    const slug = nameOf(given);
    const key = Channels.keyOf({ given, named });
    const done = await Channels[verb]({ given, key, author: authorOf() });
    console.log(
      verb === "invite"
        ? `${done.name} is a guest of #${slug}: an @ reaches it, and it keeps its own workstream`
        : `${done.name} left #${slug}, so an @ no longer reaches it`,
    );
    return 0;
  };

const react = async ({ slug: given, words, values }: ChannelRun): Promise<number> => {
  const [post = "", emoji = ""] = words;
  if (!post || !emoji) throw new Refusal("react needs the post and the emoji: react <id> :eyes:", 2);
  const slug = nameOf(given);
  const remove = !!values.remove;
  const done = await Channels.react({ given, author: authorOf(), post, emoji, remove });
  const shown = Emoji.parse(emoji) ?? emoji;
  const code = Emoji.codeOf(shown);
  const what = code ? `${shown} :${code}:` : shown;
  const faces = Faces.all();
  const first = done.first && (done.first === "YOU" ? "the user" : `${faces.get(done.first)?.name ?? "someone"} \`${done.first}\``);
  const taken = first ? `, and ${first} took it first, so check with them before you start` : "";
  if (!done.changed)
    console.log(`${remove ? `you had no ${what} on` : `you already reacted ${what} to`} ${post}, so nothing changed${taken}`);
  else console.log(`${remove ? `took back ${what} from` : `reacted ${what} to`} ${post} in #${slug}${taken}`);
  return 0;
};

const channel = async ({ slug, values }: ChannelRun): Promise<number> => {
  const taken = Channels.take({
    given: slug,
    reader: authorOf(),
    ...(values.upto ? { upto: values.upto } : {}),
    ...(values.new ? { fresh: true } : {}),
  });
  if (values.json) {
    console.log(JSON.stringify(taken, null, 2));
    return 0;
  }
  const who = whoOf(taken, Faces.all());
  const crew = taken.members.map(
    ({ key, role, presence, agent }) =>
      `${agent?.name ?? key} ${role} ${key}${presence === "offline" ? " (offline)" : ""}`,
  );
  console.log(
    [
      `#${taken.slug}  ${taken.title}${taken.archived ? "  archived, read only" : ""}`,
      `Members: ${crew.join(", ") || "none yet"}`,
      "",
      ...(taken.lines.length
        ? taken.lines.map((one) => lineOf(one.kind, one, who))
        : [values.new ? "Nothing new." : "Nothing said yet."]),
      ...(taken.reactions.length
        ? [
            "",
            "the user reacted to your posts since you last read:",
            ...taken.reactions.map(
              ({ post, emoji, code, text }) =>
                `  ${emoji}${code ? ` :${code}:` : ""} on ${post}: ${Plain.of(text).slice(0, REACTION_QUOTE)}`,
            ),
          ]
        : []),
      "",
      `Answer in a thread with: sidecar task ${taken.slug} post "<text>" --thread <id>`,
    ].join("\n"),
  );
  return 0;
};

export const ChannelVerbs = { channel, invite: guest("invite"), post, react, uninvite: guest("uninvite") };
