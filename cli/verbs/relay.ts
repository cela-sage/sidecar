import { resolve } from "node:path";
import z from "zod";
import { Refusal } from "../../lib/refusal.ts";
import type { RelayRow, RelayOutcome } from "../../shared/types/conversation/relay.ts";
import { filled } from "../../shared/utils/filled.ts";
import { Args } from "../args.ts";
import { ServerCall } from "../client.ts";
import { Env } from "../../lib/env.ts";
import { Count } from "../../shared/utils/count.ts";

const USAGE =
  'sidecar relay lists conversations, sidecar relay <key|name> "<text>" [--slug s] sends, sidecar relay --project <key> "<text>" lands an ask on that project\'s Project Lead, who starts with it when nobody leads it yet, sidecar relay --domain <project-domain> "<text>" lands an ask on that domain\'s Domain Lead, sidecar relay --self "<text>" sends to this conversation, and sidecar relay --new "<text>" --team s|--domain <project-domain>|--ticket s [--agent a] [--cwd d] [--model m] [--effort e] [--raised] starts one seated there, which names itself, in its project\'s folder, or under sidecar probe in the probe\'s folder and owned by it, unless --cwd says another, which an Individual Contributor needs where the project has more than one folder: an Accountable Lead or Individual Contributor, the default, takes --team, a Domain Lead or Solution Lead --domain, a QA agent its domain\'s QA team, and --raised starts an Individual Contributor on the raised model, effort and line';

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

const run = async (argv: string[]): Promise<number> => {
  const { values, positionals } = Args.read(argv, {
    text: ["agent", "cwd", "domain", "effort", "model", "project", "slug", "team", "ticket"],
    switches: ["help", "new", "raised", "self"],
  });
  const { help, new: isNew, self: isSelf, slug, domain, project, raised: isRaised, ...options } = values;
  if (help) return (console.log(USAGE), 0);
  if (isNew) {
    const [text] = positionals;
    if (!text) throw new Refusal(`nothing to start. ${USAGE}`);
    const cwd = options.cwd ? resolve(options.cwd) : undefined;
    const { probe } = Env.sidecar;
    const started = await ServerCall.ask({
      path: "relay/new",
      body: { ...options, text, ...filled({ cwd, domain, isRaised, probe }) },
      reply: Started,
      isOnce: true,
    });
    const { key, note, raised } = started;
    console.log(`started  ${key}  ${started.cwd}`);
    if (raised) console.log(`raised  ${raised.model} ${raised.effort}  ${Count.whole(raised.line)}`);
    if (note) console.log(`note  ${note}`);
    return 0;
  }
  const [who = "", text = ""] = isSelf || domain || project ? ["", ...positionals] : positionals;
  if (!who && !isSelf && !domain && !project) {
    list((await ServerCall.ask({ path: "relay/list", reply: Rows })).rows);
    return 0;
  }
  const sent = await ServerCall.ask({
    path: "relay/send",
    body: { who, text, ...filled({ slug, isSelf, domain, project }) },
    reply: Sent,
    isOnce: true,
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

export const RelayCommand = { run };
