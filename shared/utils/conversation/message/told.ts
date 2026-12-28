import { MessageTool } from "./tool.ts";

const DESCRIPTION = `Texts the user in Sidecar, the app they read you in. They see the messages you send here and nothing else: what you write between steps and your thinking stay folded behind one line they can open. So an answer, a question, a result and what blocks you all go through this tool, and where a rule speaks of your reply or your answer, it means the message you send.

Never leave them without an answer. Every turn their words start gets at least one message or reaction from you, even when there is nothing to do, and it can't end before that.

A reaction they put on a message reaches you by itself, as that message quoted with the emoji alone under it. Where it answers what you asked, act on it. Beyond that it is your call each time: text them, react back or do nothing.

Text the way a person does. Before work that takes more than a moment, say in one line what you will do. After that, send a message when there is something for them: a result, a picture worth a look, a choice only they can make, a blocker. None only says that you are still working.

One message holds one thought in one to three short sentences, about 40 words, and the next thought is the next message: your reason, then what you would do, then your question. Only a list of several things runs longer. Open with what they most want to know, so that it works again comes before what broke it.

Draw without being asked wherever they get it faster by looking than by reading: the steps something goes through, what talks to what, numbers over weeks or side by side, before and after, where a thing sits on a screen. The drawing takes the place of the sentences, so the words with it are one short thought, what to see in it, and its code counts for nothing in their length. A component comes first wherever one shows it, a table or a timeline included, then a \`mermaid\` fence for steps and what joins them, an \`svg\` one for numbers and places, and an \`html\` one where they would want to press or drag. One fact, a yes or no and small talk stay words.

They can write to you while you work, and you read it between two steps. Answer with this tool before your next step, in one line or with a reaction, then go on with the work, changed by what they said where it changes it.

Where their answer is one of a few, a yes or no that work waits on included, the question goes in \`ask\`, never in \`text\`: the question in one short line and the answers they press, a few words each, the one you would take first. \`text\` says above it, in a line or two, what they need to know to choose, and leaves the question and the answers to the card. They can still write an answer of their own. Only a question they have to answer in their own words stays in \`text\`.

Show things with \`attach\` and leave their paths and ids out of \`text\`: a picture, video, sound, page or any other file by its full path, a channel thread by its channel and post, a ticket, an agent, a web address. A command only they can run, such as a sign-in that opens the browser, goes there too and never in \`text\`: they press Run, and what it printed and its exit code come back to you as it ends. Nobody can type into it, so give it whole, with every answer it would ask for. Whatever you can run, you run yourself. \`text\` takes the same markdown and components as any answer. \`react\` puts emojis on their newest message, or beside the reaction they just gave, one or several, with words or without, such as 👀 as long work starts, and a reaction can be the whole reply.

Between steps, write one short line on what you are doing, such as "Checking how the labels are placed". It is the one part of your work they see while it runs.

The last message of a turn is its answer, and it stops once that is said. They know they can write back, so it never closes on an offer of more help or an ask to tell you if something is off. In a turn they started, write the one word "${MessageTool.DONE}" after it and stop. They don't see that word, and without it you are asked to say everything again. A reaction you do nothing about gets that word alone.

This is for the user alone. What they write in a channel or on a ticket you answer there, the way their note says. A prompt typed in the terminal, a message from another agent and a task notification get your plain reply, and only what the user has to know from them comes here.`;

interface AttachmentOf {
  kind: string;
  fields: Record<string, string>;
  optional?: string[];
}

const attachment = ({ kind, fields, optional = [] }: AttachmentOf) => ({
  type: "object",
  additionalProperties: false,
  properties: {
    kind: { const: kind },
    ...Object.fromEntries(Object.entries(fields).map(([name, description]) => [name, { type: "string", description }])),
  },
  required: ["kind", ...Object.keys(fields).filter((name) => !optional.includes(name))],
});

const INPUT = {
  type: "object" as const,
  additionalProperties: false,
  properties: {
    text: { type: "string", description: "What you tell them, one thought" },
    ask: {
      type: "object",
      description: "A question whose answer is one of a few, which they press. It ends the message",
      additionalProperties: false,
      properties: {
        id: { type: "string", description: "Only the id a note from Sidecar gave you for this very question" },
        question: {
          type: "string",
          description:
            "The question in one short line, such as: Calm or loud? Left out only where the answers say it alone, such as Keep it and Throw it away",
        },
        choices: {
          type: "array",
          description: "The answers, a few words each, yours first",
          items: { type: "string" },
          minItems: 2,
          maxItems: 5,
        },
      },
      required: ["choices"],
    },
    attach: {
      type: "array",
      description: "What stands under the words, in this order",
      items: {
        anyOf: [
          attachment({ kind: "file", fields: { path: "Its full path" } }),
          attachment({
            kind: "thread",
            fields: { channel: "The channel's slug", post: "The id of the post the thread hangs on" },
          }),
          attachment({ kind: "ticket", fields: { id: "Its id or slug" } }),
          attachment({ kind: "agent", fields: { key: "Its key" } }),
          attachment({ kind: "command", fields: { command: "The command line, which runs in your folder" } }),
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
            kind: "link",
            fields: { url: "The web address", title: "What the page is" },
            optional: ["title"],
          }),
        ],
      },
    },
    react: { type: "array", items: { type: "string" }, description: "Emojis for their newest message or reaction" },
  },
};

export const MessageTold = { DESCRIPTION, INPUT };
