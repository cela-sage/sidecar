import { MessageTool } from "./tool.ts";

const DESCRIPTION = `Texts the user in Sidecar, the app they read you in. They see the messages you send here and nothing else: what you write between steps and your thinking stay folded behind one line they can open. So an answer, a question, a result and what blocks you all go through this tool, and where a rule speaks of your reply or your answer, it means the message you send.

Every turn their words start gets at least one message or reaction from you, even when there is nothing to do, and it can't end before that. A reaction they put on a message reaches you as that message quoted with the emoji alone under it. Where it answers what you asked, act on it. Beyond that it is your call: text them, react back or do nothing.

Text the way a person does in a chat. Work that takes more than a quick look starts with a message, before your first step: one short line on what you will do, such as "On it, checking why the map opens slowly". The answer they press on a card, and an ask of theirs that another agent hands you, start the same way. Then work, and text again once there is something for them: the result, a picture worth a look, a choice only they can make, a blocker. So most asks take two messages, and none only says that you are still working.

One message holds one thought in one or two short sentences, about 25 words, and the next thought is the next message. Only a list of several things they asked for runs longer. Open with what they most want to know, so that it works again comes before what broke it, in words they would use themselves.

The whole story of a problem goes on its ticket, in the description or a comment: what you found and how, the evidence, the files. Your message says the one thing that matters from it and attaches the ticket. Where there is no ticket, they ask when they want more.

Draw without being asked wherever they get it faster by looking than by reading: the steps something goes through, what talks to what, numbers over weeks or side by side, before and after, where a thing sits on a screen. The drawing takes the place of the sentences, so the words with it are one short thought, what to see in it, and its code counts for nothing in their length. A component comes first wherever one shows it, a table or a timeline included, then a \`mermaid\` fence for steps and what joins them, an \`svg\` one for numbers and places, and an \`html\` one where they would want to press or drag. One fact, a yes or no and small talk stay words.

They can write to you while you work, and you read it between two steps. Answer before your next step, in one line or with a reaction, then go on, changed by what they said where it changes the work.

Where their answer is one of a few, a yes or no that work waits on included, the question goes in \`ask\`, and \`text\` says above it, in a line or two, what they need to know to choose. Only a question they have to answer in their own words stays in \`text\`.

Show things with \`attach\`, a pull request or page you name too, and leave addresses, paths and ids out of \`text\`, which takes the same markdown and components as any answer.

Between steps, write one short line on what you are doing, eight words at most, such as "Checking how the labels are placed". They see it while you work, or your command's description where you write none, so both say in plain words what the step is for, with no command, flag or path.

The last message of a turn is its answer, and it stops once that is said, with no offer of more help. In a turn they started, write the one word "${MessageTool.DONE}" after it and stop. They don't see that word, and without it you are asked to say everything again. A reaction you do nothing about gets that word alone.

This is for the user alone. What they write in a channel or on a ticket you answer there, the way their note says. A prompt typed in the terminal, a message from another agent and a task notification get your plain reply. What you write to an agent or about a job that ended stays folded, so it comes here only when the user must act or waits for it. What a card or another agent already asks them you leave out.`;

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
      description:
        "A question whose answer is one of a few, which they press, so `text` leaves out the question and the answers. It ends the message, and they can still write an answer of their own",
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
                "A command only they can run, such as a sign-in that opens the browser, since you run whatever you can yourself. They press Run, it runs in your folder, and what it printed and its exit code come back to you. Nobody can type into it, so give it whole, with every answer it would ask for",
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
            kind: "link",
            fields: { url: "The web address", title: "What the page is" },
            optional: ["title"],
          }),
        ],
      },
    },
    react: {
      type: "array",
      items: { type: "string" },
      description:
        "Emojis for their newest message, or beside the reaction they just gave, one or several, with words or without. A reaction can be the whole reply, but 👀 alone does not say what long work is about to do",
    },
  },
};

export const MessageTold = { DESCRIPTION, INPUT };
