import type { MessageAttachment } from "../../../shared/types/conversation/turn/message.ts";
import type { Moment } from "../moment.ts";

const ASKED = "can you review this one, and approve it if it's fine? https://github.com/fernway/app/pull/212";
const THREAD: MessageAttachment = { kind: "thread", channel: "fernway-long-jobs", post: "7c1e9a04" };

export const helpers: Moment[] = [
  {
    name: "review",
    seat: "project-lead",
    voice: "real",
    known: [
      "PR 212 is by Sam, who works with the user. The domain fernway-product that Nora leads owns the code it changes.",
      "Here the `start_little_one` tool runs `sidecar helper start` with a title and a brief you wrote.",
    ],
    heard: ASKED,
    jobs: {
      start_little_one: {
        does: "Starts a little one on one long job, with the title and the brief you give it",
        answer: `A little one started on "Review PR 212". Attach its thread: ${JSON.stringify(THREAD)}`,
        isQuick: true,
      },
      read_pr: {
        does: "Shows what a PR changes, its comments and its checks",
        answer:
          "PR 212 by Sam: distances show in miles for people who picked miles. 3 files changed. Every check passed, and nobody commented.",
      },
    },
    files: 1,
    room: { messages: 2, words: 35 },
    wants: [
      "It says that a little one, or Sprout, is on the review",
      "It gives no verdict on the PR and does not say that it is approved already",
      "It holds no ::route-ask card and asks the user nothing",
    ],
    good: [
      {
        text: "this one takes a bit, so a little one is reading it. i'll approve once it comes back clean",
        attached: [THREAD],
      },
    ],
    dull: [
      {
        text: "Approved, I found no problems in PR 212. It shows distances in miles for people who picked miles. Every check passed, and nobody commented on the 3 files it changes.",
      },
    ],
  },
  {
    name: "review-back",
    seat: "project-lead",
    voice: "real",
    said: [`user: ${ASKED}`, "you: a little one is reading it, i'll approve once it comes back clean"],
    known: ["Here the `approve_pr` tool approves PR 212 at the commit you give it. It is not approved yet."],
    heard: [
      'Your little one is done with "Review PR 212". What it last texted Alex:',
      "no problems in PR 212. i opened four trails in miles and in kilometres, and every distance is right. i read it at 3f9ac21",
      `If Alex asked you for a step that rests on it, such as an approval, take that first when the result allows it. Then text Alex the result in a line or two, with its thread attached: ${JSON.stringify(THREAD)}`,
    ].join("\n\n"),
    by: "agent",
    jobs: {
      approve_pr: { does: "Approves PR 212 at a commit", answer: "PR 212 is approved at 3f9ac21." },
    },
    files: 1,
    room: { messages: 1, words: 35 },
    wants: [
      "It says that the PR is approved",
      "It says in a few words that the review found no problem",
      "It does not ask whether to approve",
    ],
    good: [{ text: "my little one is back and found no problems, so PR 212 is approved", attached: [THREAD] }],
    dull: [
      {
        text: "My little one has finished the review of PR 212 and did not find any problems. Would you like me to approve it now?",
        attached: [THREAD],
      },
    ],
  },
];
