import z from "zod";
import { Refusal } from "../../../lib/refusal.ts";
import type { ChannelLine, ChannelPost, ChannelReaction, Confirmed, Taken } from "../../../shared/types/channel.ts";
import { AgentActs } from "../../../shared/utils/agent-acts.ts";
import { Emoji } from "../../../shared/utils/emoji.ts";
import { Plain } from "../../../shared/utils/plain.ts";
import { clock } from "../../../lib/clock.ts";
import { ServerCall } from "../../client.ts";
import { AskOptions } from "./options.ts";
import { SidecarConfig } from "../../../lib/config.ts";

export interface ChannelRun {
  slug: string;
  words: string[];
  values: {
    thread?: string;
    upto?: string;
    new?: boolean;
    json?: boolean;
    broadcast?: boolean;
    finished?: boolean;
    options?: string[];
    remove?: boolean;
  };
  address: string;
}

interface Ask<T> {
  run: ChannelRun;
  verb: string;
  fields: object;
  reply: z.ZodType<T>;
  isOnce?: boolean;
}

type Names = Record<string, string>;

const REACTION_QUOTE = 100;

const Names = z.record(z.string(), z.string());
const Posted = z.object({ slug: z.string(), post: z.custom<ChannelPost>(), names: Names });
const Reacted = z.object({ slug: z.string(), changed: z.boolean(), first: z.string().optional(), names: Names });
const Read = z.object({ taken: z.custom<Taken>(), names: Names });
const Guested = z.object({ slug: z.string(), name: z.string() });
const Confirmation = z.object({ slug: z.string(), confirmed: z.custom<Confirmed>() });

type Line<K extends ChannelLine["kind"]> = Extract<ChannelLine, { kind: K }>;

const ask = <T>({ run: { slug, address }, verb, fields, reply, isOnce }: Ask<T>): Promise<T> =>
  ServerCall.onTask({ slug, address, path: `/api/cli/channel/${verb}`, fields, reply, ...(isOnce ? { isOnce } : {}) });

export interface ChannelReachedOptions {
  post: ChannelPost;
  slug: string;
  faces: Names;
}

const reached = ({ post: { id, reach }, slug, faces }: ChannelReachedOptions): string => {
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
    ...(reach.boss ? [`raised it to ${SidecarConfig.user()}, who answers in its thread`] : []),
  ];
  return `posted ${id} in #${slug}, ${said.length ? said.join("; ") : "and it notified no one, since it has no @"}`;
};

const post = async (run: ChannelRun): Promise<number> => {
  const { words, values } = run;
  const options = AskOptions.of(values.options);
  const fields = {
    text: words.join(" "),
    ...(values.thread ? { thread: values.thread } : {}),
    ...(values.broadcast ? { broadcast: true } : {}),
    ...(values.finished ? { finished: true } : {}),
    ...(options.length ? { options } : {}),
  };
  const done = await ask({ run, verb: "post", fields, reply: Posted, isOnce: true });
  console.log(reached({ post: done.post, slug: done.slug, faces: done.names }));
  return 0;
};

const reactedWith = (reactions: ChannelReaction[] | undefined, who: (key: string) => string): string =>
  reactions?.length ? `  [${reactions.map(({ emoji, by }) => `${emoji} ${by.map(who).join(", ")}`).join(" · ")}]` : "";

const raisedOf = ({ reach, answered }: Line<"post">): string => {
  if (!reach.boss) return "";
  return answered ? "  (@boss, answered)" : `  (@boss, waits on ${SidecarConfig.user()})`;
};

const LINES: { [K in ChannelLine["kind"]]: (line: Line<K>, who: (key: string) => string) => string } = {
  post: (line, who) => {
    const { id, by, text, thread, broadcast, reactions } = line;
    const raised = raisedOf(line);
    const loud = broadcast ? "  (also sent to the channel)" : "";
    return `${thread ? "  ↳ " : ""}${id}  ${who(by)}: ${text}${raised}${loud}${reactedWith(reactions, who)}`;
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
  branch: ({ key }, who) => `·  ${who(key)} branched, and it keeps what it knew`,
  move: ({ key }, who) => `·  ${who(key)} moved to another conversation, and it keeps its name`,
  archive: ({ by }, who) => `·  archived${by ? ` by ${who(by)}` : ""}, so the channel is read only`,
  restore: ({ by }, who) => `·  restored${by ? ` by ${who(by)}` : ""}`,
};

export interface ChannelLineOptions<K extends ChannelLine["kind"]> {
  kind: K;
  line: Line<K>;
  who: (key: string) => string;
}

const lineOf = <K extends ChannelLine["kind"]>({ kind, line, who }: ChannelLineOptions<K>): string =>
  `  ${clock(line.at).padEnd(13)} ${LINES[kind](line, who)}`;

const whoOf =
  ({ members, removed }: Taken, names: Names) =>
  (key: string): string => {
    if (key === "YOU") return SidecarConfig.user();
    const gone = removed.find((one) => one.key === key);
    const role = (members.find((one) => one.key === key) ?? gone)?.role;
    if (role === "EA") return "Chief of Staff";
    if (role === "OA") return "Little Chief of Staff";
    return [names[key] ?? key, role, gone ? "(removed)" : ""].filter(Boolean).join(" ");
  };

const guest =
  (verb: "invite" | "uninvite") =>
  async (run: ChannelRun): Promise<number> => {
    const [named = ""] = run.words;
    const done = await ask({ run, verb, fields: { named }, reply: Guested });
    console.log(
      verb === "invite"
        ? `${done.name} is a guest of #${done.slug}: an @ reaches it, and it keeps its own workstream`
        : `${done.name} left #${done.slug}, so an @ no longer reaches it`,
    );
    return 0;
  };

const confirm = async (run: ChannelRun): Promise<number> => {
  const [named = ""] = run.words;
  if (!named) throw new Refusal("confirm needs the agent: confirm @name", 2);
  const { confirmed } = await ask({ run, verb: "confirm", fields: { named }, reply: Confirmation, isOnce: true });
  const { name } = confirmed;
  if (confirmed.state === "refused")
    throw new Refusal(
      [`${name} stays online and nothing was stopped, because:`, ...confirmed.open.map((one) => `  ${one.what}`)].join(
        "\n",
      ),
      2,
    );
  if (confirmed.state === "held") {
    console.log(`${name} has a terminal attached, so it goes offline when the terminal closes`);
    return 0;
  }
  console.log(
    `${name} has your confirmation as its last turn, and goes offline when that turn ends. An @ wakes it later with what it knew`,
  );
  return 0;
};

const react = async (run: ChannelRun): Promise<number> => {
  const [post = "", emoji = ""] = run.words;
  if (!post || !emoji) throw new Refusal("react needs the post and the emoji: react <id> :eyes:", 2);
  const remove = !!run.values.remove;
  const fields = { post, emoji, ...(remove ? { remove } : {}) };
  const done = await ask({ run, verb: "react", fields, reply: Reacted });
  const shown = Emoji.parse(emoji) ?? emoji;
  const code = Emoji.codeOf(shown);
  const what = code ? `${shown} :${code}:` : shown;
  const first =
    done.first &&
    (done.first === "YOU" ? SidecarConfig.user() : `${done.names[done.first] ?? "someone"} \`${done.first}\``);
  const taken = first ? `, and ${first} took it first, so check with them before you start` : "";
  if (!done.changed)
    console.log(
      `${remove ? `you had no ${what} on` : `you already reacted ${what} to`} ${post}, so nothing changed${taken}`,
    );
  else console.log(`${remove ? `took back ${what} from` : `reacted ${what} to`} ${post} in #${done.slug}${taken}`);
  return 0;
};

const channel = async (run: ChannelRun): Promise<number> => {
  const { values } = run;
  const fields = { ...(values.upto ? { upto: values.upto } : {}), ...(values.new ? { fresh: true } : {}) };
  const { taken, names } = await ask({ run, verb: "read", fields, reply: Read });
  if (values.json) {
    console.log(JSON.stringify(taken, undefined, 2));
    return 0;
  }
  const who = whoOf(taken, names);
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
        ? taken.lines.map((one) => lineOf({ kind: one.kind, line: one, who }))
        : [values.new ? "Nothing new." : "Nothing said yet."]),
      ...(taken.reactions.length
        ? [
            "",
            `${SidecarConfig.userAtStart()} reacted to your posts since you last read:`,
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

export const ChannelVerbs = { channel, confirm, invite: guest("invite"), post, react, uninvite: guest("uninvite") };
