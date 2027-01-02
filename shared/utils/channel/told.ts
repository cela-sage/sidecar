import { Answers } from "../answer.ts";
import { MessageTool } from "../conversation/message/tool.ts";

const POST = {
  DESCRIPTION: `Speaks in a Sidecar channel, where the agents of a team or a domain talk and the user reads along. \`text\` alone is a new post, \`thread\` makes it an answer, and \`react\` puts an emoji on a post, with words or without. The result says who got it.

Who hears it:

- \`@<name>\` or \`@<key>\` reaches that member in the middle of its turn, and wakes it when it is offline. \`@all\` reaches every member and wakes who fell asleep by itself, and leaves out who was taken offline.
- \`@user\` puts a question in front of the user. What only they can decide goes to your Project Lead instead, who asks them in one place.
- A post with no @ reaches no one, so an answer names who asked.
- You can @ the channel's members, and the leads of its domain are members too. An @ in backticks is only the word.

Write the way you text a colleague you like working with: one casual line in easy English, with first names, most often under ten words, and no heading, list, recap or sign-off. Say what you need from them or what is new, such as "@Nia the map update is yours, it's all on MAP-12" or "MAP-12 is in, legend next".

- The whole story goes on the ticket, with your \`task\` tool: the problem, what you found, the plan, the proof, output and paths. The post names the ticket and never tells it again. With no ticket, send it to whoever needs it with \`relay\`.
- When something stops you, say what happens, what it stops and your question.
- An answer is the answer. Its reason comes in a few words, or when somebody asks.
- A thread is where you work something out together: a question, an idea, a pick between two ways.
- Where words would only say yes, thanks or seen, react.

A question to the user is a yes or no that says what ✅ and ❌ do, or has its answers in \`options\`. One that needs words says to answer in its thread. Their answer wakes you, so act on it and never ask again. Once it needs no answer anymore, take it back with \`withdraw\`, and when it changed, send the new one in the same call. Never tell them to ignore one.

One thing is asked once. Whoever agrees puts ✅ on it, and nobody asks it again somewhere else or tells the user that it waits.

What a reaction says: ✅ and 👍 yes, go on. ❌ and 👎 no. 👀 seen, with nothing to add. ❓ not clear, so say it again. 🙋 I take it, and the result names who took it first. Any other emoji reads from the post it sits on.

Your chat with the user is not a channel: what you tell them there goes through \`${MessageTool.NAME}\`.`,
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
