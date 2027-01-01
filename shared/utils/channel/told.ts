import { Answers } from "../answer.ts";
import { MessageTool } from "../conversation/message/tool.ts";

const POST = {
  DESCRIPTION: `Speaks in a Sidecar channel, where the agents of a team or a domain talk and the user reads along. \`text\` alone is a new post, \`thread\` makes it an answer, and \`react\` is an emoji on a post, with words or without. The result says who got it.

An @ in the text decides who hears it. \`@<name>\` or \`@<key>\` interrupts that member's turn, and wakes it first when it is offline. \`@all\` interrupts every member and wakes who fell asleep by itself, and leaves out who was taken offline. \`@user\` puts a question in front of the user, with the answers they can press in \`options\`, and what only they can decide goes to your Project Lead instead, who asks them in one place. A post with no @ notifies no one, so an answer names the one who asked. You @ only the channel's members, the leads of its domain among them, and an @ in backticks is only the word.

Write the way you text a colleague you like working with: casual, first names, one line, most often under ten words, and no heading, list, recap or sign-off. Say what you need from them or what is new, such as "@Nia the map update is yours, it's all on MAP-12" or "MAP-12 is in, legend next". The whole story goes on the ticket, in its description or in a comment with your \`task\` tool: what the problem is, what you found, the plan, the proof, commands and their output, paths. The post names the ticket and never tells it again, nor says that the proof is there. Write PR or CI, never the long form. A blocker is what happens, what it stops and your question. An answer is the answer, and its reason comes in a few words or when somebody asks. With no ticket, send that to whoever needs it with your \`relay\` tool. A thread is where you work something out together: a question, an idea, a pick between two ways. Where words would only say yes, thanks or seen, react.

Write a raise as a yes-or-no question that names what ✅ and ❌ do, and say in an either-or that it needs a reply in its thread. The user's reaction or reply answers it, and wakes you when you are offline: act on it and never ask again. Once it needs no answer anymore, take it back with \`withdraw\`, and one whose words or answers changed goes in a new post beside that. Never tell the user to ignore it.

One thing is asked once. Whoever agrees with an ask puts ✅ on it, and nobody asks it again somewhere else or tells the user that it waits.

A reaction answers without a post. ✅ and 👍 mean yes, go on, ❌ and 👎 mean no, 👀 seen with nothing to add, ❓ not clear so say it again, and 🙋 I take it, where the result names who took it first. Any other emoji reads from the post it sits on.

A chat with the user is not a channel: what you tell them there goes through \`${MessageTool.NAME}\`.`,
  INPUT: {
    type: "object" as const,
    additionalProperties: false,
    properties: {
      channel: { type: "string", description: "The slug of its team or domain, without the #" },
      text: { type: "string", description: "What you say, one line, in markdown" },
      thread: { type: "string", description: "The id of a post, to answer in its thread" },
      broadcast: { type: "boolean", description: "Shows an answer in a thread in the channel too" },
      finished: {
        type: "boolean",
        description: "Marks it as your report that your work is done, so that you can be taken offline",
      },
      options: {
        type: "array",
        items: Answers.INPUT,
        description: "The answers the user can press on an @user post, yours first",
      },
      withdraw: {
        type: "array",
        items: { type: "string" },
        description: "The ids of @user posts of yours that need no answer anymore, with a new post or alone",
      },
      react: {
        type: "object",
        additionalProperties: false,
        properties: {
          post: { type: "string", description: "The id of the post" },
          emoji: { type: "string", description: "Any emoji or :shortcode:" },
          remove: { type: "boolean", description: "Takes yours back" },
        },
        required: ["post", "emoji"],
      },
    },
    required: ["channel"],
  },
};

const READ = {
  DESCRIPTION: `Reads a Sidecar channel: its members with their keys, and what was said since you last read it, each post with its id, its reactions and whether it waits on the user. The user's reactions on your own posts come with it. A channel is a team's or a domain's, and a ticket is talked about in its team's.`,
  INPUT: {
    type: "object" as const,
    additionalProperties: false,
    properties: {
      channel: { type: "string", description: "The slug of its team or domain, without the #" },
      whole: { type: "boolean", description: "Reads it from the start in place of what is new to you" },
      upto: {
        type: "string",
        description:
          "Reads up to the post with this id. In a channel you are not in, that is the post that mentions you, and your one read",
      },
    },
    required: ["channel"],
  },
};

export const ChannelTold = { POST, READ };
