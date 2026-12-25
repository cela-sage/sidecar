import z from "zod";
import { Refusal } from "../../../lib/refusal.ts";
import type { Confirmed } from "../../../shared/types/channel.ts";
import { ServerCall } from "../../client.ts";
import { AskOptions } from "./options.ts";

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

const Told = z.object({ text: z.string() });
const Guested = z.object({ slug: z.string(), name: z.string() });
const Confirmation = z.object({ slug: z.string(), confirmed: z.custom<Confirmed>() });

const ask = <T>({ run: { slug, address }, verb, fields, reply, isOnce }: Ask<T>): Promise<T> =>
  ServerCall.onTask({ slug, address, path: `/api/cli/channel/${verb}`, fields, reply, ...(isOnce ? { isOnce } : {}) });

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
  const { text } = await ask({ run, verb: "post", fields, reply: Told, isOnce: true });
  console.log(text);
  return 0;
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
  const fields = { post, emoji, ...(run.values.remove ? { remove: true } : {}) };
  const { text } = await ask({ run, verb: "react", fields, reply: Told });
  console.log(text);
  return 0;
};

const channel = async (run: ChannelRun): Promise<number> => {
  const { slug, values } = run;
  const fields = {
    ...(values.upto ? { upto: values.upto } : {}),
    ...(values.new ? { fresh: true } : {}),
    ...(values.json ? { json: true } : {}),
  };
  const { text } = await ask({ run, verb: "read", fields, reply: Told });
  console.log(text);
  if (!values.json) console.log(`\nAnswer in a thread with: sidecar task ${slug} post "<text>" --thread <id>`);
  return 0;
};

export const ChannelVerbs = { channel, confirm, invite: guest("invite"), post, react, uninvite: guest("uninvite") };
