import { SidecarConfig } from "../../../lib/config.ts";
import type { ChannelLine, ChannelPost, ChannelReaction, Taken } from "../../../shared/types/channel.ts";
import { AgentActs } from "../../../shared/utils/agent-acts.ts";
import { Emoji } from "../../../shared/utils/emoji.ts";
import { Handles } from "../../../shared/utils/handles.ts";
import { Plain } from "../../../shared/utils/plain.ts";
import { plural } from "../../../shared/utils/text.ts";
import { When } from "../../../shared/utils/when.ts";
import { Faces } from "../conversation/list/avatar.ts";

type Line<K extends ChannelLine["kind"]> = Extract<ChannelLine, { kind: K }>;

type Who = (key: string) => string;

interface PostedText {
  slug: string;
  post: ChannelPost;
}

interface ReactedText {
  slug: string;
  post: string;
  emoji: string;
  remove?: boolean;
  changed: boolean;
  first?: string;
}

interface WithdrawnText {
  slug: string;
  gone: string[];
  settled: string[];
}

interface ReadText {
  taken: Taken;
  fresh?: boolean;
}

const REACTION_QUOTE = 100;
const READ_MAX = 30_000;

const posted = ({ slug, post: { id, reach } }: PostedText): string => {
  const faces = Faces.names();
  const names = (list: string[]): string => list.map((key) => faces[key] ?? `\`${key}\``).join(", ");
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
    ...(reach.user
      ? [`raised it to ${SidecarConfig.user()}, who answers in its thread, and \`withdraw\` with ${id} takes it back`]
      : []),
  ];
  return `posted ${id} in #${slug}, ${said.length ? said.join("; ") : "and it notified no one, since it has no @"}`;
};

const reactedWith = (reactions: ChannelReaction[] | undefined, who: Who): string =>
  reactions?.length ? `  [${reactions.map(({ emoji, by }) => `${emoji} ${by.map(who).join(", ")}`).join(" · ")}]` : "";

const raisedOf = ({ reach, answered, withdrawn }: Line<"post">): string => {
  if (!reach.user) return "";
  if (withdrawn && !answered) return `  (@${Handles.USER}, withdrawn)`;
  return `  (@${Handles.USER}, ${answered ? "answered" : `waits on ${SidecarConfig.user()}`})`;
};

const LINES: { [K in ChannelLine["kind"]]: (line: Line<K>, who: Who) => string } = {
  post: (line, who) => {
    const { id, by, text, thread, broadcast, reactions } = line;
    const raised = raisedOf(line);
    const loud = broadcast ? "  (also sent to the channel)" : "";
    const at = thread ? `  ↳ ${id} in thread ${thread}` : id;
    return `${at}  ${who(by)}: ${text}${raised}${loud}${reactedWith(reactions, who)}`;
  },
  join: ({ key, by, note }, who) =>
    `·  ${who(key)} joined${by ? `, spawned by ${who(by)}` : ""}${note ? `, ${note}` : ""}`,
  invite: ({ key, by }, who) => `·  ${who(key)} joined as a guest${by ? `, invited by ${who(by)}` : ""}`,
  uninvite: ({ key, by }, who) =>
    `·  ${who(key)} left${by ? `, uninvited by ${who(by)}` : ""}, so an @ no longer reaches it`,
  offline: ({ keys, by, confirmed }, who) =>
    `·  ${keys.map(who).join(", ")} ${by ? `taken offline by ${who(by)}` : "went offline"}${confirmed ? ", confirmed" : ""}`,
  online: ({ keys, by }, who) => `·  ${keys.map(who).join(", ")} back online${by ? `, resumed by ${who(by)}` : ""}`,
  control: ({ key, by, act }, who) =>
    `·  ${who(by)} ${AgentActs[act].done(who(key))}, approved by ${SidecarConfig.user()} with Touch ID`,
  removed: ({ keys }, who) => `·  ${keys.map(who).join(", ")} left the channel, so an @ no longer reaches it`,
  leave: ({ keys }, who) => `·  ${keys.map(who).join(", ")} left, since its title does not place it in this domain`,
  clear: ({ key, by }, who) =>
    `·  ${who(key)}'s context cleared${by ? ` by ${who(by)}` : ""}, so it remembers nothing from before`,
  respawn: ({ key, by = "YOU" }, who) =>
    `·  ${who(by)} respawned ${who(key)}${by === "YOU" ? "" : `, approved by ${SidecarConfig.user()} with Touch ID`}, so it remembers nothing from before`,
  assign: ({ key, by = "YOU" }, who) =>
    `·  ${who(by)} gave ${who(key)} a new job, which it starts in an empty chat with what its memory holds`,
  branch: ({ key }, who) => `·  ${who(key)} branched, and it keeps what it knew`,
  move: ({ key }, who) => `·  ${who(key)} moved to another conversation, and it keeps its name`,
  archive: ({ by }, who) => `·  archived${by ? ` by ${who(by)}` : ""}, so the channel is read only`,
  restore: ({ by }, who) => `·  restored${by ? ` by ${who(by)}` : ""}`,
};

interface LineText<K extends ChannelLine["kind"]> {
  kind: K;
  line: Line<K>;
  who: Who;
}

const lineOf = <K extends ChannelLine["kind"]>({ kind, line, who }: LineText<K>): string =>
  `  ${When.stamp(line.at).padEnd(15)} ${LINES[kind](line, who)}`;

const whoIn = ({ members, removed }: Taken): Who => {
  const names = Faces.names();
  return (key) => {
    if (key === "YOU") return SidecarConfig.user();
    const gone = removed.find((one) => one.key === key);
    const role = (members.find((one) => one.key === key) ?? gone)?.role;
    if (role === "OA") return "Sprout";
    return [names[key] ?? key, role, gone ? "(removed)" : ""].filter(Boolean).join(" ");
  };
};

const linesIn = (taken: Taken): string[] => {
  const who = whoIn(taken);
  const texts = taken.lines.map((line) => lineOf({ kind: line.kind, line, who }));
  let from = Math.max(texts.length - 1, 0);
  let size = texts[from]?.length ?? 0;
  for (let next = texts[from - 1]; next && size + next.length <= READ_MAX; next = texts[from - 1]) {
    size += next.length;
    from -= 1;
  }
  const older = taken.lines[from - 1];
  const left = older ? [`  ${plural(from, "earlier line")} left out, which a read with upto ${older.id} shows`] : [];
  return [...left, ...texts.slice(from)];
};

const reactionsIn = ({ reactions }: Taken): string[] =>
  reactions.length
    ? [
        "",
        `${SidecarConfig.userAtStart()} reacted to your posts since you last read:`,
        ...reactions.map(
          ({ post, emoji, code, text }) =>
            `  ${emoji}${code ? ` :${code}:` : ""} on ${post}: ${Plain.of(text).slice(0, REACTION_QUOTE)}`,
        ),
      ]
    : [];

const read = ({ taken, fresh }: ReadText): string => {
  const crew = taken.members.map(
    ({ key, role, presence, agent }) =>
      `${agent?.name ?? key} ${role} ${key}${presence === "offline" ? " (offline)" : ""}`,
  );
  return [
    `#${taken.slug}  ${taken.title}${taken.archived ? "  archived, read only" : ""}`,
    `Members: ${crew.join(", ") || "none yet"}`,
    "",
    ...(taken.lines.length ? linesIn(taken) : [fresh ? "Nothing new." : "Nothing said yet."]),
    ...reactionsIn(taken),
  ].join("\n");
};

const reacted = ({ slug, post, emoji: asked, remove, changed, first }: ReactedText): string => {
  const emoji = Emoji.parse(asked) ?? asked;
  const code = Emoji.codeOf(emoji);
  const what = code ? `${emoji} :${code}:` : emoji;
  const taker = first === "YOU" ? SidecarConfig.user() : `${Faces.names()[first ?? ""] ?? "someone"} \`${first}\``;
  const taken = first ? `, and ${taker} took it first, so check with them before you start` : "";
  if (changed) return `${remove ? `took back ${what} from` : `reacted ${what} to`} ${post} in #${slug}${taken}`;
  return `${remove ? `you had no ${what} on` : `you already reacted ${what} to`} ${post}, so nothing changed${taken}`;
};

const withdrawn = ({ slug, gone, settled }: WithdrawnText): string =>
  [
    ...(gone.length ? [`withdrew ${gone.join(", ")} in #${slug}`] : []),
    ...(settled.length ? [`${settled.join(", ")} waited on nothing anymore`] : []),
  ].join("; ");

export const ChannelText = { posted, reacted, read, withdrawn };
