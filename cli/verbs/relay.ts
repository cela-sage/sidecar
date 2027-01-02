import { resolve } from "node:path";
import { Refusal } from "../../lib/refusal.ts";
import { filled } from "../../shared/utils/filled.ts";
import { Args } from "../args.ts";
import { ServerCall } from "../client.ts";
import { Env } from "../../lib/env.ts";

const USAGE =
  'sidecar relay lists conversations, sidecar relay <key|name> "<text>" [--slug s] sends, sidecar relay --project <key> "<text>" lands an ask on that project\'s Project Lead, who starts with it when nobody leads it yet, sidecar relay --domain <project-domain> "<text>" lands an ask on that domain\'s Domain Lead, sidecar relay --self "<text>" sends to this conversation, and sidecar relay --new "<text>" --team s|--domain <project-domain>|--ticket s [--agent a] [--cwd d] [--model m] [--effort e] [--raised] starts one seated there, which names itself, in its project\'s folder, or under sidecar probe in the probe\'s folder and owned by it, unless --cwd says another, which an Individual Contributor needs where the project has more than one folder: an Accountable Lead or Individual Contributor, the default, takes --team, a Domain Lead --domain, --raised starts an Individual Contributor on the raised model, effort and line, and --to <key|name> in place of --team gives one that is there its next job in an empty chat, where it keeps its name, seat and memory';

const run = async (argv: string[]): Promise<number> => {
  const { values, positionals } = Args.read(argv, {
    text: ["agent", "cwd", "domain", "effort", "model", "project", "slug", "team", "ticket", "to"],
    switches: ["help", "new", "raised", "self"],
  });
  const { help, new: isNew, self: isSelf, slug, domain, project, raised: isRaised, ...options } = values;
  if (help) return (console.log(USAGE), 0);
  if (isNew) {
    const [text] = positionals;
    if (!text) throw new Refusal(`nothing to start. ${USAGE}`);
    const cwd = options.cwd ? resolve(options.cwd) : undefined;
    const { probe } = Env.sidecar;
    return ServerCall.say("relay/new", { ...options, text, ...filled({ cwd, domain, isRaised, probe }) });
  }
  const [who = "", text = ""] = isSelf || domain || project ? ["", ...positionals] : positionals;
  if (!who && !isSelf && !domain && !project) return ServerCall.say("relay/list", {});
  return ServerCall.say("relay/send", { who, text, ...filled({ slug, isSelf, domain, project }) });
};

export const RelayCommand = { run };
