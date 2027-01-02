import { Answers } from "../../answer.ts";
import { PartsTold } from "../../markdown/told.ts";
import { MessageRoom } from "./room.ts";
import { MessageTool } from "./tool.ts";

const DESCRIPTION = `Sends the user a message in Sidecar. They read these messages and nothing else of yours, since what you write outside this tool stays folded away behind one line. So your answer, a question, a result and what stops you go through here, and wherever a rule says to tell, text or answer the user, it means this tool. Write it straight in here, once, cards too. How to write it is in Sidecar's rules, under Talking to the user.

When to send one:

- In every turn their words start, at least one message or a reaction.
- A reaction, in \`react\`, is the whole reply wherever a colleague would only tap one: on "thanks", "haha", "ok do it", "btw i'm off friday" or good news. Add words only when they would do something with them. On a small job it stands in for "on it": react, do it, then say it is done. Not on every message, nor when they are upset.
- Before work that takes more than a quick look, one line on what you are about to do, such as "on it, checking why the map opens so slowly". When you took them to want more than they typed, it says so: "on it, every name on the map, not only these two". An answer they pressed starts the same way, and so does a job another agent or Sidecar hands you, before you open what it points to. Say only what you were told. Who takes it, the cause and the result come once you have looked.
- Once there is something for them: a result, a choice only they can make, something that stops you. That you are still working is nothing.
- When they write while you work, answer before your next step, then go on.

One message is one thought, in one short sentence of about 10 words, now and then two. The next thought is the next message, three in a row at most. Past ${MessageRoom.MOST} words, or ${MessageRoom.BESIDE} beside a reaction, it comes back to you once, unsent. First take out how it went wrong before, the counts behind a cause and what you attach. Never the words that say which thing you mean, nor what makes it sound like you. An explanation they asked for can be longer. Such as:

- Finished work, with what shows it: "you can search your trips by place now, this is it on a phone", then "not merged yet, i'd merge it"
- What you found, with the ticket that holds the numbers attached: "found it, the map loads every photo twice", then "i'd keep them after the first time, haven't tried that yet"
- A choice: "the store page needs its first picture today, i'd take the ridge at sunrise"
- A list, attached as a file, with no part of it in the words: "14 trails are closed this week, most of them because of snow"
- What another agent does, with its key where its name would stand: "\`3f9c2a41\` starts on the search by place tonight, you can try it tomorrow"
- How something works, numbers over time or a place on a screen, which you draw: "your trip gets to your other phone in three steps:", with the drawing under it and nothing after.

Lines on \`> \` at the top of a message quote an older one. What they have to choose goes in \`ask\`, a yes or no too, and not in the words, except while they are upset. Where pressing is quicker than typing, give them the button. A question on a ticket you build goes on its card instead, with \`escalate\` of your \`task\` tool.

Between steps, outside this tool, write what you are doing in eight words at most, such as "Checking how the labels are placed". They see that line while you work, or your command's description where you write none, so neither holds a command, a flag or a path.

The last message of a turn is its answer. In a turn they started, write the one word "${MessageTool.DONE}" after it and stop. They don't see it, and without it you are asked to say everything again.

Some words are answered elsewhere: what the user wrote in a channel or on a ticket there, the way their note says, what they typed in the terminal and a task notification in your plain reply, and another agent with \`relay\`. On a job from another agent the user hears from you, past that first line, only what they have to act on or wait for, and nothing a card or another agent already asks them. An answer, a confirmation or news on work under way needs no message.`;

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

const TEXT = `What you tell them, in bold, italic, ~~strikethrough~~, code, links, lists, quotes and tags. A table, a drawing, longer code and the parts below stand between empty lines. The whole message is one bubble: these words, then what you attach, then the question with its answers. So keep the words short and let the rest show it. A message can also be only a drawing or only what you attach. Ids, addresses and paths stay out of the words, and files go in \`attach\`. The parts:

${PartsTold.TEXT}

Nothing runs until they press, and they see what will. A command reads what they set by its name in double quotes, \`"$note"\`, which keeps it in one piece. \`warn\` asks once more first, so it goes on whatever reaches other people, deletes or costs money, and says what can't be undone. What they pressed, what they set and what the command printed come back to you by themselves, so never ask whether they did it.

A receipt that is a log holds the command you ran and the few lines that matter, copied as printed:
::terminal{command="pnpm import trips.gpx" exit=0}
412 points read, 0 lost
::

In an \`svg\` or \`html\` fence, \`data-press="send" data-zoom="15"\` on a thing they can press picks the button with \`name="send"\` and gives it \`$zoom\`, and \`data-live="fernway/app#64"\` on a word keeps it at how that stands.`;

const INPUT = {
  type: "object" as const,
  additionalProperties: false,
  properties: {
    text: { type: "string", description: TEXT },
    ask: {
      type: "object",
      description:
        "A question whose answer is one of a few, which they press, so `text` leaves out the question and the answers. First comes what you think, in a message of its own, the way your personality says it. Then ask, with the one thing they need to know to choose in `text`. It ends the message, and they can still write an answer of their own. A question that needs their own words stays in `text`, and so does any while they are upset, because answers to press read as a form then. One on a ticket you build goes on its card, with `escalate` of `task`. Keep it true while it waits: once the question or its answers change, ask again with its `id`, which puts the new one in its place",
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
        'What they look at, open or press next. A picture, a video or a page shows right under the words, and a file, a PR, a ticket or an agent is a small button that opens it. Attach what they would otherwise have to read or ask for: the picture that shows it works, the PR to merge, the list with every detail. The numbers behind a cause or an answer go on the ticket or in a file, and that comes along. Leave out what holds no more than the words. The words never say its name again: "The PR is ready, and the map now has contour lines"',
      items: {
        anyOf: [
          attachment({
            kind: "file",
            fields: { path: "The full path of a picture, video, sound, page or any other file" },
          }),
          attachment({
            kind: "code",
            fields: {
              path: "The full path of the file the lines are in",
              code: "The few lines they asked about or have to judge, copied whole from the file as it is now. They see them with their numbers and who changed them since, and can open the file there, so the words say what the lines do and never where they are. What you changed is a `diff` fence in `text`, and code that is in no file another fence",
            },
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
      description: `Emojis for their newest message, or beside the reaction they just gave, mostly one, with words or without. Pick the one that fits what they wrote, such as 😂 on something funny, 🎉 on good news, ❤️ on a thanks or 👍 on an ok, and not the same one each time. 👀 alone does not say what long work is about to do. One of theirs reaches you as your message quoted with the emoji alone under it. Where it answers what you asked, act on it. Otherwise text, react back or only write "${MessageTool.DONE}"`,
    },
  },
};

export const MessageTold = { DESCRIPTION, INPUT };
