import { Refusal } from "../../../lib/refusal.ts";
import { Priority, TaskState, TicketLabel } from "../../../shared/types/workstream/state.ts";
import { Args } from "../../args.ts";
import { ChannelVerbs } from "./channel.ts";
import { TaskVerbs } from "./tool.ts";

const TASK_USAGE = `usage: sidecar task new "<title>" [--description "<line>"] [--domain <project-domain> | --parent <slug>] [--bug | --permanent]
       sidecar task <slug>
       sidecar task <slug> state <${TaskState.join("|")}> [--reason "why"] [--on "who"] [--testing qa,you,pr|none]
       sidecar task <slug> assign <project|domain> | team <slug> | label <${TicketLabel.join("|")}> | priority <${Priority.join("|")}>
       sidecar task <slug> rename "<title>" | describe "<line>" | describe --clear
       sidecar task <slug> comment ["<text>"] [--kind handoff|qa|needs-you|receipt] [--attach <file> ...]
       sidecar task <slug> done | pass ["<note>"] | back "<note>"
       sidecar task <slug> escalate "<question>" [--options "first" --options "second"] [--quote "<text>"] | hire "<who, why, tier>"
       sidecar task <slug> judge "<verdict>" [--pick <n>] [--thread <n>] [--settle]
       sidecar task <slug> decide <n|"words"> [--thread <n>] | decide --told "<their words>" [--thread <n>]
       sidecar task <slug> raise|confirm|invite|uninvite <@name|key> | allocate <@name|key> <tokens|400k>
       sidecar task <slug> post "<text>" [--thread <id> [--broadcast]] [--finished] [--options "first" --options "second"]
       sidecar task <slug> react <id> <emoji|:shortcode:> [--remove]
       sidecar task <slug> channel [--new] [--upto <id>] [--json]
An agent does the same with its tools: task, post and channel.`;

const argsOf = (argv: string[]) =>
  Args.read(argv, {
    text: [
      "description",
      "domain",
      "kind",
      "on",
      "parent",
      "pick",
      "quote",
      "reason",
      "testing",
      "thread",
      "told",
      "upto",
    ],
    lists: ["attach", "options"],
    switches: ["broadcast", "bug", "clear", "finished", "json", "new", "permanent", "remove", "settle"],
  });

export type Values = ReturnType<typeof argsOf>["values"];

export interface Run {
  slug: string;
  words: string[];
  values: Values;
}

const isChannelVerb = (verb: string): verb is keyof typeof ChannelVerbs => Object.hasOwn(ChannelVerbs, verb);

const run = async (argv: string[]): Promise<number> => {
  const { positionals, values } = argsOf(argv);
  const [slug, verb, ...words] = positionals;
  if (!slug) {
    console.error(TASK_USAGE);
    return 2;
  }
  if (slug === "new") return TaskVerbs.create(positionals.slice(1).join(" "), values);
  if (!verb) return TaskVerbs.read(slug);
  const one = { slug, words, values };
  if (isChannelVerb(verb)) return ChannelVerbs[verb](one);
  if (TaskVerbs.isVerb(verb)) return TaskVerbs.run(verb, one);
  throw new Refusal(`no task verb '${verb}'\n\n${TASK_USAGE}`, 2);
};

export const TaskCommand = { run };
