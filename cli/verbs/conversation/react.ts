import { parseArgs } from "node:util";
import z from "zod";
import { Refusal } from "../../../lib/refusal.ts";
import type { CliChatReacted } from "../../../shared/types/reaction.ts";
import { ServerCall } from "../../client.ts";

const USAGE = `usage: sidecar react <emoji|:shortcode:> [--remove]
  put an emoji on the user's last message in this conversation, or take yours back`;

const QUOTE = 80;

const Reacted = z.object({ changed: z.boolean(), text: z.string() }) satisfies z.ZodType<CliChatReacted>;

const react = async (args: string[]): Promise<number> => {
  const { positionals, values } = parseArgs({
    args,
    allowPositionals: true,
    options: { remove: { type: "boolean" } },
  });
  const [emoji] = positionals;
  if (!emoji) return (console.log(USAGE), 0);
  const { changed, text } = await ServerCall.post({
    address: ServerCall.loopback,
    path: "/api/cli/react",
    body: { emoji, session: ServerCall.sessionOf(), ...(values.remove ? { remove: true } : {}) },
    reply: Reacted,
  });
  const on = `"${text.slice(0, QUOTE)}"`;
  if (!changed) console.log(`${values.remove ? `you had no ${emoji}` : `your ${emoji} is already`} on ${on}`);
  else console.log(`${values.remove ? `took ${emoji} back from` : `put ${emoji} on`} ${on}`);
  return 0;
};

const run = (args: string[]): Promise<number> =>
  react(args).catch((error: unknown) => {
    if (!(error instanceof Refusal)) throw error;
    console.error(error.message);
    return error.code;
  });

export const ReactCommand = { run };
