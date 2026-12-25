import { resolve } from "node:path";
import { parseArgs } from "node:util";
import z from "zod";
import { Refusal } from "../../lib/refusal.ts";
import type { RelayRow, RelayOutcome } from "../../shared/types/conversation/relay.ts";
import { ServerCall } from "../client.ts";

const USAGE =
  'sidecar relay lists conversations, sidecar relay <key|name> "<text>" [--slug s] sends, sidecar relay --domain <project-domain> "<text>" lands an ask on that domain\'s Domain Lead, sidecar relay --self "<text>" sends to this conversation, and sidecar relay --new "<text>" --team s|--domain <project-domain>|--ticket s [--agent a] [--cwd d] [--model m] [--effort e] [--raised] starts one seated there, which names itself, in its project\'s folder, or under sidecar probe in the probe\'s folder and owned by it, unless --cwd says another, which an Individual Contributor needs where the project has more than one folder: an Accountable Lead or Individual Contributor, the default, takes --team, a Domain Lead or Solution Lead --domain, a QA agent its domain\'s QA team, and --raised starts an Individual Contributor on the raised model, effort and line';

const Rows = z.object({ rows: z.custom<RelayRow[]>() });
const Sent = z.custom<RelayOutcome>();
const Started = z.object({
  key: z.string(),
  cwd: z.string(),
  note: z.string().optional(),
  raised: z.object({ model: z.string(), effort: z.string(), line: z.number() }).optional(),
});

const row = ({ key, status, name, cwd, isSelf }: RelayRow): string =>
  `${key}  ${status}  ${name}  ${cwd}${isSelf ? "  (this session)" : ""}`;

const list = (rows: RelayRow[]): void => console.log(rows.map(row).join("\n") || "no live session");

export interface RelayAskOptions<T> {
  verb: string;
  body: object;
  reply: z.ZodType<T>;
}

const ask = <T>({ verb, body, reply }: RelayAskOptions<T>): Promise<T> =>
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
      cwd: { type: "string" },
      model: { type: "string" },
      effort: { type: "string" },
      agent: { type: "string" },
      team: { type: "string" },
      ticket: { type: "string" },
      raised: { type: "boolean" },
      domain: { type: "string" },
      help: { type: "boolean" },
    },
    allowPositionals: true,
  });
  const { help, new: isNew, self: isSelf, slug, domain, raised: isRaised, ...options } = values;
  if (help) return (console.log(USAGE), 0);
  if (isNew) {
    const [text] = positionals;
    if (!text) throw new Refusal(`nothing to start. ${USAGE}`);
    const cwd = options.cwd ? resolve(options.cwd) : undefined;
    const probe = process.env.SIDECAR_PROBE;
    const started = await ask({
      verb: "new",
      body: {
        ...options,
        text,
        ...(cwd ? { cwd } : {}),
        ...(domain ? { domain } : {}),
        ...(isRaised ? { isRaised } : {}),
        ...(probe ? { probe } : {}),
      },
      reply: Started,
    });
    const { key, note, raised } = started;
    console.log(`started  ${key}  ${started.cwd}`);
    if (raised) console.log(`raised  ${raised.model} ${raised.effort}  ${Math.round(raised.line / 1000)}k`);
    if (note) console.log(`note  ${note}`);
    return 0;
  }
  const [who = "", text = ""] = isSelf || domain ? ["", ...positionals] : positionals;
  if (!who && !isSelf && !domain) {
    list((await ask({ verb: "list", body: {}, reply: Rows })).rows);
    return 0;
  }
  const sent = await ask({
    verb: "send",
    body: { who, text, ...(slug ? { slug } : {}), ...(isSelf ? { isSelf } : {}), ...(domain ? { domain } : {}) },
    reply: Sent,
  });
  if (sent.kind === "unmatched") {
    console.error(sent.why);
    list(sent.rows);
    return 1;
  }
  if (sent.woke) console.log(`woke  ${sent.row.key}`);
  if (sent.said === "dropped")
    console.error(
      "Claude Code dropped it as a repeat of your last message there, so change the words and send it again",
    );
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
