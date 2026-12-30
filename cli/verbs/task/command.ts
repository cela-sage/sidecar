import { Refusal } from "../../../lib/refusal.ts";
import { Priority, TaskState, TicketLabel } from "../../../shared/types/workstream/state.ts";
import { Workstreams } from "../../../shared/utils/workstream/name.ts";
import { Args } from "../../args.ts";
import { ChannelVerbs } from "./channel.ts";
import { LaneVerbs } from "./workstream.ts";
import { NewVerb } from "./new.ts";
import { TicketVerbs } from "./ticket.ts";

const TASK_USAGE = `usage: sidecar task new "<title>" | sidecar task <slug> [verb]
  new "<title>" [--description "<line>"] [--permanent | --bug] [--parent <slug>] [--domain <project-domain>]
                             write a task with the four parts as headings, and print its slug; inside a team a new
                             temporary one is a spinoff, a document and a thread in the team's channel, a Domain
                             Lead's lands in its own domain's backlog, --domain files it in that domain's backlog,
                             and any other the router files in the domain it belongs to,
                             leaving it unassigned only when the task says too little to tell;
                             --bug files a bug ticket, which goes to your team's backlog and needs no refinement;
                             --permanent opens a workstream that abstracts a part of the project and never closes,
                             where a temporary one, the default, is a spinoff that closes when it ships;
                             --parent files a subtask of that ticket, its own ticket in the parent's domain backlog,
                             which then takes one team and goes through todo and review on its own
  (no verb)                  where it stands: its state, what waits on a decision, your decisions, the history
  state <state> [--reason "why"] [--on "who"] [--testing qa,you,pr|none]
                             set its state, one of ${TaskState.join(", ")}; waiting needs --reason; todo is the
                             user's move or its Domain Lead's, on a refined ticket or a bug, and needs --testing,
                             mostly none, since its team checks its own work; either of them sends finished work to a
                             tester after all with review --testing qa
  assign <project|domain>    put it on a project and in a domain, such as cela-product; a project alone takes your
                             domain, or its only one, and no agent goes on a workstream in no domain; a temporary
                             workstream on a project is a ticket, and it lands in the project's backlog
  label ${TicketLabel.join("|")}
                             a ticket's label in the backlog: draft as it is filed, refine when the draft is ready to be
                             refined, refined when its spec is complete
  priority ${Priority.join("|")}
                             a ticket's priority, which orders the tickets in todo before their age does
  team <slug>                give a ticket to a team of its project, whose Accountable Lead plans it
  comment ["<text>"] [--kind handoff|qa|needs-you|receipt] [--attach <file> ...]
                             read a ticket's comments when given no text or --attach, or add a brief comment with
                             optional attached screenshots, videos, or log files (copied into uploads/<slug>/)
  pass ["<note>"]            the review step a ticket is at passes: the ticket's QA agent passes the QA step (after
                             attaching a --kind qa comment with user-side receipts), and the user passes any step;
                             the next step takes it, and the user's accept or merge signs it off
  back "<note>"              the review step sends the ticket back to todo, with what is wrong (after a --kind qa
                             comment when QA sends it back), so Sidecar hands it to its team's lead again with the
                             note, and the review starts again at its first step once the work is handed off; the user
                             also sends back a finished ticket until signing it off
  rename "<title>"           retitle it, keeping its slug, so every link to it holds
  describe "<line>" | --clear
                             set or clear its one-line description, at most ${Workstreams.DESCRIPTION_MAX} characters, which the channel's topic and
                             the tree row's tip show
  escalate "<question>" [--options "first option" --options "second" | --options a,b] [--quote "the text it is about"]
                             ask what the task can't go on without: a red thread on it, blocked, which its Domain Lead
                             answers, then its Project Lead, then the user;
                             each of several --options is one option whatever its commas, a,b splits only one-word
                             options, and one value holding a comma and a space is refused
  allocate <key> <tokens|400k>
                             the Accountable Lead sets an Individual Contributor's line, from its seat's line up to
                             600k, and the line holds across its tasks until it is changed
  raise <@name|key>          the Accountable Lead, the Domain Lead or the user moves a running Individual Contributor to
                             the raised seat for research or an investigation: its model switches, its line goes to the
                             allocation ceiling, it hears one line saying so, and the team's history records it
  hire "<who, why, tier>"    propose a specialist, which the user approves or refuses like an escalation
  judge "<verdict>" [--pick <n>] [--thread <n>] [--settle]
                             a lead's read of the open escalation and its pick, first the Domain Lead's and then the
                             Project Lead's, before it reaches the user; --settle settles one within the lead's reach
                             as its decision, and the conversation that asked hears it; judge --settle alone settles
                             the standing verdict
  decide <n|"words"> [--thread <n>]
                             settle it, and the conversation that asked hears the decision
  decide --told "<their words>" [--thread <n>]
                             an agent files what the user told it as their answer, under its own name on the user's word;
                             their words, or an option's number, are the decision
  done                       an Individual Contributor's work on a temporary workstream is finished and waits on the user's
                             mark; only the user's own terminal, the status strip or the tree row's menu archives it; it
                             refuses on a permanent workstream, which never closes; a ticket goes to review at its first
                             tester, and needs a --kind handoff comment on the ticket first; from who did it, it needs a
                             receipt there that shows it: a picture, a recording, a document or another file with
                             --attach, the log in a fenced block, or in a --kind receipt comment the link of its page
  post "<text>" [--thread <id> [--broadcast]] [--finished] [--options "first answer" --options "second"]
                             say it in the task's channel, or in a thread with --thread, and with --broadcast also in
                             the channel itself; no @ notifies no one,
                             @<name> or @<key> interrupts that member, @all every member online, @user raises it to
                             the user; --finished marks it as your report that your work is done, so your Accountable
                             Lead, your Domain Lead, the user or a Project Lead can take you offline; --options,
                             one per answer, are what the user can press to answer an @user post
  confirm <@name|key>        its Accountable Lead, the Domain Lead, a Project Lead or the user confirms an agent's
                             finished report: the agent gets one last turn and goes offline when it ends, and an @
                             wakes it later with what it knew; it refuses, and stops nothing, while the agent has a
                             turn, a command, a task, a workflow, a question or a raise open
  react <id> <emoji|:shortcode:> [--remove]
                             react to a post with any emoji, which does nothing when you already did, and --remove takes
                             yours back; 🙋 takes a post, and the reply names who took it first
  channel [--new] [--upto <id>] [--json]
                             read the channel, only what is new since your last read with --new, with the reactions the user
                             left on your posts that did not reach you; outside the channel, --upto the message that mentioned you is your one read
  invite <@name|key>         make an agent a guest of the channel, which keeps its own title and workstream; the user,
                             a Project Lead or the channel's Domain Lead only
  uninvite <@name|key>       take a guest out of the channel again
Every verb but post, react, channel, invite, uninvite and confirm lands in the task's history, which Individual Contributor turns join on their own.`;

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

const isChannelVerb = (verb?: string): verb is keyof typeof ChannelVerbs => !!verb && Object.hasOwn(ChannelVerbs, verb);

const run = async (argv: string[]): Promise<number> => {
  const { positionals, values } = argsOf(argv);
  const [slug, verb, ...words] = positionals;
  if (!slug) {
    console.error(TASK_USAGE);
    return 2;
  }
  const one = { slug, words, values };
  if (slug !== "new" && isChannelVerb(verb)) return ChannelVerbs[verb](one);
  if (slug === "new") return NewVerb.created({ title: positionals.slice(1).join(" "), values });
  if (!verb) return LaneVerbs.show(one);
  const act = LaneVerbs.verbs[verb] ?? TicketVerbs.verbs[verb];
  if (!act) throw new Refusal(`no task verb '${verb}'\n\n${TASK_USAGE}`, 2);
  return act(one);
};

export const TaskCommand = { run };
