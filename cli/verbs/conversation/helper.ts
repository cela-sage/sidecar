import z from "zod";
import { Refusal } from "../../../lib/refusal.ts";
import type { Helper, HelperPhase } from "../../../shared/types/helper.ts";
import { ServerCall } from "../../client.ts";

const USAGE = `usage: sidecar helper
       sidecar helper start "<title>" "<brief>"
       sidecar helper done ["<result>"]
       sidecar helper home <post>
Start gives one long job to a new little Chief of Staff, which works on it in its own thread of its Chief of Staff's room. The brief is all it knows of the job. It prints the thread to attach to a message.
Done is the little one's own word that its job is over, once the result is in the thread or with it as "<result>". It goes home when the user has seen it, and its conversation is deleted.
Home sends one of your little ones home, done or not, and deletes its conversation. <post> is the post of its thread, and its messages stay.
Alone it lists the little ones of this project, with the thread of each.`;

const One = z.custom<Helper>();
const Listed = z.custom<Helper[]>();

const SAID: Record<HelperPhase, string> = {
  working: "working",
  waiting: "stopped, waits for an answer",
  done: "done, not seen yet",
  home: "home",
};

interface HelperAsk<T> {
  verb: string;
  body?: object;
  reply: z.ZodType<T>;
}

const ask = <T>({ verb, body = {}, reply }: HelperAsk<T>): Promise<T> =>
  ServerCall.post({
    address: ServerCall.loopback,
    path: `/api/cli/helper/${verb}`,
    body: { session: ServerCall.sessionOf(), ...body },
    reply,
    isOnce: verb !== "list",
  });

const threadOf = ({ room, id }: Helper): string => JSON.stringify({ kind: "thread", channel: room, post: id });

const start = async ([title = "", brief = "", ...rest]: string[]): Promise<void> => {
  if (!title.trim() || !brief.trim() || rest.length) throw new Refusal(USAGE, 2);
  const helper = await ask({ verb: "start", body: { title, brief }, reply: One });
  console.log(`A little one started on "${helper.title}". Attach its thread: ${threadOf(helper)}`);
};

const done = async ([result, ...rest]: string[]): Promise<void> => {
  if (rest.length) throw new Refusal(USAGE, 2);
  const helper = await ask({ verb: "done", ...(result ? { body: { result } } : {}), reply: One });
  console.log(`"${helper.title}" is done, and Chief of Staff hears of it now. Write "Done." and end your turn.`);
};

const home = async ([post = "", ...rest]: string[]): Promise<void> => {
  if (!post.trim() || rest.length) throw new Refusal(USAGE, 2);
  const helper = await ask({ verb: "home", body: { post }, reply: One });
  console.log(`The little one on "${helper.title}" is home.`);
};

const list = async (): Promise<void> => {
  const helpers = await ask({ verb: "list", reply: Listed });
  const lines = helpers.map((one) => `[${SAID[one.phase]}] ${one.title}  ${threadOf(one)}`);
  console.log(lines.join("\n") || "no little one has had a job yet");
};

const VERBS: Record<string, (words: string[]) => Promise<void>> = { done, home, start };

const run = async ([verb, ...words]: string[]): Promise<number> => {
  const act = verb ? VERBS[verb] : list;
  try {
    if (!act) throw new Refusal(USAGE, 2);
    await act(words);
    return 0;
  } catch (error) {
    if (!(error instanceof Refusal)) throw error;
    console.error(error.message);
    return error.code;
  }
};

export const HelperCommand = { run };
