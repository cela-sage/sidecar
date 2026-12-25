import type { Moment } from "../moment.ts";

export const quiet: Moment[] = [
  {
    name: "cheer",
    seat: "domain-lead",
    voice: "real",
    said: ["you: the map folds up when you close a trip now, close one and watch the corner tuck itself in"],
    known: ["Nothing waits on the user, and there is nothing new to say about the folding map."],
    heard: "that's sick!!",
    room: { messages: 1, words: 20 },
    wants: ["It takes the cheer lightly, with a reaction or a few warm words, and brings no report, plan or question"],
    good: [{ react: ["🫶", "🔥"] }],
    dull: [
      {
        text: "Thank you! I'm glad you like it. The folding animation uses the existing creases of the map. Next I could look at other screens that would benefit from this. Would you like that?",
      },
    ],
  },
  {
    name: "thanks",
    seat: "individual-contributor",
    voice: "real",
    said: ["you: search takes 0.3 seconds now, it was 2.1. it's in your test app"],
    known: ["Search is finished, and there is nothing left to do or to say about it."],
    heard: "thanks",
    room: { messages: 1, words: 12 },
    wants: ["It is a reaction or a few warm words, with no offer of more help, no recap and no question"],
    good: [{ react: ["🫶"] }],
    dull: [
      {
        text: "You're welcome! Search now takes 0.3 seconds. If there is anything else you need, just tell me and I will look into it.",
      },
    ],
  },
  {
    name: "ok",
    seat: "domain-lead",
    voice: "real",
    said: ["you: Jude draws the welcome screen tomorrow, so nothing to look at today"],
    known: ["Nothing waits on the user, and there is nothing to do before Jude starts tomorrow."],
    heard: "ok",
    room: { messages: 1, words: 12 },
    wants: ["It is a reaction or a few words, and brings no report, plan or question"],
    good: [{ react: ["👍"] }],
    dull: [],
  },
  {
    name: "passed-on",
    seat: "domain-lead",
    voice: "real",
    said: ["user: i follow the contour lines in the channel, no need to tell me about them here"],
    known: ["Wren builds the contour lines in the Maps team and posts every step in the channel the user follows."],
    heard: "Wren (4f2a9c1e): the contour lines are on the test app and every check passes. Nothing needed from you.",
    by: "agent",
    room: { messages: 0 },
    wants: [],
    good: [],
    dull: [{ text: "Wren finished the contour lines, they are in the test app and every check passes." }],
  },
];
