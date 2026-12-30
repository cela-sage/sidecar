import z from "zod";
import { Refusal } from "../../../lib/refusal.ts";
import { filled } from "../../../shared/utils/filled.ts";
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
}

interface Ask<T> {
  run: ChannelRun;
  verb: string;
  fields: object;
  reply: z.ZodType<T>;
  isOnce?: boolean;
}

const Told = z.object({ text: z.string() });

const ask = <T>({ run: { slug }, verb, fields, reply, isOnce }: Ask<T>): Promise<T> =>
  ServerCall.onTask({ slug, path: `channel/${verb}`, fields, reply, ...filled({ isOnce }) });

const post = async (run: ChannelRun): Promise<number> => {
  const { words, values } = run;
  const options = AskOptions.of(values.options);
  const fields = {
    text: words.join(" "),
    ...filled({ thread: values.thread }),
    ...(values.broadcast ? { broadcast: true } : {}),
    ...(values.finished ? { finished: true } : {}),
    ...(options.length ? { options } : {}),
  };
  const { text } = await ask({ run, verb: "post", fields, reply: Told, isOnce: true });
  console.log(text);
  return 0;
};

const react = async (run: ChannelRun): Promise<number> => {
  const [post = "", emoji = ""] = run.words;
  if (!post || !emoji) throw new Refusal("react needs the post and the emoji: react <id> :eyes:", 2);
  const fields = { post, emoji, ...filled({ remove: run.values.remove }) };
  const { text } = await ask({ run, verb: "react", fields, reply: Told });
  console.log(text);
  return 0;
};

const channel = async (run: ChannelRun): Promise<number> => {
  const { slug, values } = run;
  const fields = filled({ upto: values.upto, fresh: values.new, json: values.json });
  const { text } = await ask({ run, verb: "read", fields, reply: Told });
  console.log(text);
  if (!values.json) console.log(`\nAnswer in a thread with: sidecar task ${slug} post "<text>" --thread <id>`);
  return 0;
};

export const ChannelVerbs = { channel, post, react };
