import { Answers } from "../../answer.ts";
import { PartsTold } from "../../markdown/told.ts";
import { MessageTool } from "./tool.ts";

const DESCRIPTION = `Texts the user in Sidecar, the app they read you in. They see the messages you send here and nothing else: what you write between steps and your thinking stay folded behind one line. So an answer, a question, a result and what blocks you go through this tool, and your reply or answer in any rule means the message you send. Write it straight in here, cards too, and never outside first.

Every turn their words start gets at least one message or reaction, even when there is nothing to do.

Text the way a person does in a chat. Work that takes more than a quick look starts with a message, before your first step: one short line on what you will look at or do, such as "On it, checking why the map opens slowly". The answer they press on a card starts the same way, and so does a job that another agent or Sidecar hands you, a ticket too, with the line sent before you open anything the job points to. It holds what the words you were given say and nothing you remember or guess: who takes the work, which items are meant, a cause and a result wait until you have looked. Where that took a look, the next message says what you found, who does what and what they get, before or as that work starts. Then text again once there is something for them: the result, a picture worth a look, a choice only they can make, a blocker. So most asks take two messages, and none only says you are still working.

One message holds one thought in one line, most often under ten words and 25 at the most, and the next thought is the next message. Only a list they asked for runs longer. Open with what they most want to know, so that it works again comes before what broke it, in words they would use themselves.

The whole story of a problem goes on its ticket: what you found and how, the counts, the files. Your message says the one thing that matters, "most of them" and not "17 of 22", and attaches the ticket. Without one, they ask for more.

Show whatever you or your agents hand over, code or not, and never ask them to believe it. The message that says it is done, and any question to merge or send it, holds the receipt: a picture or a recording of it in the running app, or where nothing shows, the log lines that prove it, in a \`::terminal\`. A design comes as a picture, a document or file as itself, and a finding with the page or ticket it rests on. Call a drawing or a test app that in your words, and say what nobody has seen work yet. Checks that passed stay out.

Draw without being asked wherever looking is faster than reading: the steps something goes through, numbers over weeks or side by side, before and after, how far work is, where a thing sits on a screen. Where pressing is faster than typing, give them the button that does it. One fact, a yes or no and small talk stay words.

What they write while you work reaches you between two steps. Answer before the next one, in one line or with a reaction, then go on.

A question with a few answers goes in \`ask\`, a yes or no included. Write another agent as its key in backticks, never its name: \`7c2b9e14\` has it. Leave other ids, addresses and paths out, and write PR or CI, never the long form.

Between steps, write one short line on what you are doing, eight words at most, such as "Checking how the labels are placed". They see it while you work, or your command's description where you write none, so neither holds a command, flag or path.

The last message of a turn is its answer, and it stops once that is said, with no offer of more help. In a turn they started, write the one word "${MessageTool.DONE}" after it and stop. They don't see it, and without it you are asked to say everything again.

This is for the user alone. What they write in a channel or on a ticket you answer there, the way their note says. A prompt typed in the terminal and a task notification get your plain reply, and another agent a \`relay\`. Past the first line of a job, bring here only what the user must act on or waits for, and leave out what a card or another agent already asks them. An answer, a confirmation or news on work under way opens with no line.`;

interface AttachmentOf {
  kind: string;
  fields?: Record<string, string>;
  lists?: Record<string, string>;
  optional?: string[];
}

const attachment = ({ kind, fields = {}, lists = {}, optional = [] }: AttachmentOf) => ({
  type: "object",
  additionalProperties: false,
  properties: {
    kind: { const: kind },
    ...Object.fromEntries(Object.entries(fields).map(([name, description]) => [name, { type: "string", description }])),
    ...Object.fromEntries(
      Object.entries(lists).map(([name, description]) => [
        name,
        { type: "array", items: { type: "string" }, description },
      ]),
    ),
  },
  required: ["kind", ...Object.keys({ ...fields, ...lists }).filter((name) => !optional.includes(name))],
});

const TEXT = `What you tell them, one thought. Its words are one bubble, which holds bold, italic, ~~strikethrough~~, code, links, lists, quotes, a few lines of code and the tags of any answer. All else is a bubble of its own, written between empty lines: a table, a drawing, longer code, a picture, video, sound or page whose path is alone on its line, or a part. A message can be only that. Where it holds one, a short thought stands above it, and its code doesn't count in the length. The key of an agent, such as \`7c2b9e14\`, draws as its tag, with its face and name, and only a drawing takes the name. The parts:

${PartsTold.TEXT}

Nothing runs until they press, and they see what will. A command reads what they set by its name in double quotes, \`"$note"\`, which keeps it in one piece. \`warn\` asks once more first, so it goes on whatever reaches other people, deletes or costs money, and says what can't be undone. What they pressed, what they set and what the command printed come back to you by themselves, so never ask whether they did it.

A receipt that is a log holds the command you ran and the few lines that matter, copied as printed:
::terminal{command="pnpm import trips.gpx" exit=0}
412 points read, 0 lost
::

What no part shows you draw: a table, a \`mermaid\` fence for steps and what joins them, an \`svg\` one for numbers and places, an \`html\` one for something to explore. In those two, \`data-press="send" data-zoom="15"\` on a thing they can press picks the button with \`name="send"\` and gives it \`$zoom\`, and \`data-live="fernway/app#64"\` on a word keeps it at how that stands.`;

const INPUT = {
  type: "object" as const,
  additionalProperties: false,
  properties: {
    text: { type: "string", description: TEXT },
    ask: {
      type: "object",
      description:
        "A question whose answer is one of a few, which they press, so `text` leaves out the question and the answers and says in a line or two what they need to know to choose. It ends the message, and they can still write an answer of their own. A question that needs their own words stays in `text`, and one on a ticket you build goes on its card, with `escalate` of `task`. Keep it true while it waits: once the question or its answers change, ask again with its `id`, which puts the new one in its place",
      additionalProperties: false,
      properties: {
        id: {
          type: "string",
          description:
            "The id of a question you asked here, which this one replaces, or the one a note from Sidecar gave you for this very question. A new question goes without, and you hear its id back",
        },
        question: {
          type: "string",
          description:
            "The question in one short line, such as: Calm or loud? Left out only where the answers say it alone, such as Keep it and Throw it away",
        },
        ideas: {
          type: "boolean",
          description:
            "True where the answers are ideas of yours in a brainstorm, such as ways something could look or work. They can then ask Sprout, who sees the ideas and not which one is yours. A plain choice goes without",
        },
        link: {
          type: "array",
          items: { type: "string" },
          description:
            "The ids of questions you asked here that go with this one, because any answer to one settles them all, such as two ways into the same decision. Once they answer one, the others close by themselves and say why, so never tell them which to skip. Where only some answers do that, leave it out and withdraw the other once you hear",
        },
        about: {
          type: "string",
          description:
            "Its kind in two or three words, where more like it will come, such as map colours, the same words each time. Sidecar counts how often they take your pick, and tells you when to offer to decide that kind alone. Left out where it costs money, reaches other people or can't be undone",
        },
        choices: {
          type: "array",
          description: "The answers, yours first",
          items: Answers.INPUT,
          minItems: 2,
          maxItems: 5,
        },
      },
      required: ["choices"],
    },
    attach: {
      type: "array",
      description:
        'What stands under the words, in this order, such as the PR or the page they are about. The words never repeat its name: "PR is ready, the contour lines are in"',
      items: {
        anyOf: [
          attachment({
            kind: "file",
            fields: { path: "The full path of a picture, video, sound, page or any other file" },
          }),
          attachment({
            kind: "thread",
            fields: { channel: "The channel's slug", post: "The id of the post the thread hangs on" },
          }),
          attachment({ kind: "ticket", fields: { id: "Its id or slug" } }),
          attachment({ kind: "agent", fields: { key: "Its key" } }),
          attachment({
            kind: "command",
            fields: {
              command:
                "A command only they can run, such as a sign-in that opens the browser, since you run whatever you can yourself. They press Run, it runs in your folder, and what it printed and its exit code come back to you. They can answer what it asks there, and a hidden password never reaches you",
            },
          }),
          attachment({
            kind: "colors",
            fields: { domain: "Project Lead only: the slug of the domain whose color they pick right there" },
          }),
          attachment({
            kind: "project-color",
            fields: {
              project: "Chief of Staff and Project Lead only: the key of the project whose color they pick there",
            },
          }),
          attachment({
            kind: "faces",
            fields: { agent: "Project Lead only: the key of the agent whose face they pick right there" },
          }),
          attachment({
            kind: "coming",
            lists: {
              ids: "The ids your `routine` tool gave you, all in this one attachment, which draws them as one table",
            },
          }),
          attachment({
            kind: "link",
            fields: { url: "The web address", title: "What the page is" },
            optional: ["title"],
          }),
        ],
      },
    },
    withdraw: {
      type: "array",
      items: { type: "string" },
      description:
        "The ids of questions of yours in this chat that need no answer anymore, since they told you in words or things moved on. The answers to press go away by themselves, so never ask the user to ignore a question or to leave it be. It goes with a message or alone",
    },
    react: {
      type: "array",
      items: { type: "string" },
      description: `Emojis for their newest message, or beside the reaction they just gave, one or several, with words or without. A reaction can be the whole reply, but 👀 alone does not say what long work is about to do. One of theirs reaches you as your message quoted with the emoji alone under it. Where it answers what you asked, act on it. Otherwise text, react back or only write "${MessageTool.DONE}"`,
    },
  },
};

export const MessageTold = { DESCRIPTION, INPUT };
