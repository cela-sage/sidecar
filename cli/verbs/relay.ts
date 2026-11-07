import { resolve } from "node:path";
import { parseArgs } from "node:util";
import z from "zod";
import { Refusal } from "../../lib/sidecar/refusal.ts";
import type { RelayRow, RelayOutcome } from "../../shared/types/relay.ts";
import { ServerCall } from "../client.ts";

const USAGE = 'sidecar relay lists conversations, sidecar relay <key|name> "<text>" [--slug s] sends, sidecar relay --self "<text>" sends to this conversation, and sidecar relay --new "<text>" [--name t] [--cwd d] [--model m] [--effort e] [--agent a] starts one';

const Rows = z.object({ rows: z.custom<RelayRow[]>() });
const Sent = z.custom<RelayOutcome>();
const Started = z.object({ key: z.string() });

const row = ({ key, status, name, cwd, isSelf }: RelayRow): string =>
  `${key}  ${status}  ${name}  ${cwd}${isSelf ? "  (this session)" : ""}`;

const list = (rows: RelayRow[]): void => console.log(rows.map(row).join("\n") || "no live session");

const ask = <T>(verb: string, body: object, reply: z.ZodType<T>): Promise<T> =>
  ServerCall.post({
    address: ServerCall.loopback,
    path: `/api/cli/relay/${verb}`,
    body: { session: ServerCall.sessionOf(), ...body },
    reply,
    isOnce: verb !== "list",
  });

const relay = async (argv: string[]): Promise<number> => {
  const { values, positionals } = parseArgs({
    args: argv,
    options: {
      slug: { type: "string" },
      new: { type: "boolean" },
      self: { type: "boolean" },
      name: { type: "string" },
      cwd: { type: "string" },
      model: { type: "string" },
      effort: { type: "string" },
      agent: { type: "string" },
      help: { type: "boolean" },
    },
    allowPositionals: true,
  });
  const { help, new: isNew, self: isSelf, slug, ...options } = values;
  if (help) return (console.log(USAGE), 0);
  if (isNew) {
    const [text] = positionals;
    if (!text) throw new Refusal(`nothing to start. ${USAGE}`);
    const cwd = resolve(options.cwd ?? process.cwd());
    const { key } = await ask("new", { ...options, text, cwd }, Started);
    console.log(`started  ${key}  ${options.name ?? "(unnamed)"}  ${cwd}`);
    return 0;
  }
  const [who = "", text = ""] = isSelf ? ["", ...positionals] : positionals;
  if (!who && !isSelf) {
    list((await ask("list", {}, Rows)).rows);
    return 0;
  }
  const sent = await ask("send", { who, text, ...(slug ? { slug } : {}), ...(isSelf ? { isSelf } : {}) }, Sent);
  if (sent.kind === "unmatched") {
    console.error(sent.why);
    list(sent.rows);
    return 1;
  }
  if (sent.woke) console.log(`woke  ${sent.row.key}`);
  if (sent.said === "dropped")
    console.error("Claude Code dropped it as a repeat of your last message there, so change the words and send it again");
  console.log(`${sent.said}  ${row(sent.row)}`);
  return sent.said === "delivered" ? 0 : 2;
};

const run = (argv: string[]): Promise<number> =>
  relay(argv).catch((error: unknown) => {
    if (!(error instanceof Refusal)) throw error;
    console.error(error.message);
    return error.code;
  });

export const RelayCommand = { run };
