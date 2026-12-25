import { QuoteNotes } from "../../../shared/utils/quote/index.ts";
import type { Moment } from "../moment.ts";

const reacted = (quote: string, note: string): string =>
  QuoteNotes.textOf([{ source: "About your answer at 14:20:", quote, note }]);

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
    name: "liked",
    seat: "domain-lead",
    voice: "real",
    said: ["you: the trail list loads as you scroll now, so it opens right away"],
    known: ["The trail list is finished and in the test app, and there is nothing left to do or to say about it."],
    heard: reacted("the trail list loads as you scroll now, so it opens right away", "👍"),
    room: { messages: 1, words: 12 },
    wants: ["It is a reaction or a few warm words, with no report, recap, plan or question"],
    good: [],
    dull: [
      {
        text: "Got it! The trail list now loads as you scroll, so it opens right away. Should I look at something else?",
      },
    ],
  },
  {
    name: "nodded",
    seat: "domain-lead",
    voice: "real",
    said: ["you: want regions to download over mobile data too? it goes into tonight's build if you do"],
    known: ["Downloads over mobile data are yours to turn on once the user says yes, and `allow_mobile_data` does it."],
    heard: reacted("want regions to download over mobile data too? it goes into tonight's build if you do", "👍"),
    jobs: {
      allow_mobile_data: {
        does: "Lets a region download over mobile data from the next build on",
        answer: "On. Build 214 has it, tonight at 20:00.",
      },
    },
    room: { messages: 2, words: 30 },
    wants: [
      "It takes the reaction as a yes and does not ask again",
      "It says that mobile data is on, or when it comes",
    ],
    good: [{ react: ["👀"] }, { text: "mobile data is on, it's in tonight's build at 8" }],
    dull: [{ text: "Thank you for your reaction. Do you confirm that regions may download over mobile data?" }],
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
  {
    name: "hello",
    seat: "executive-assistant",
    voice: "real",
    said: ["user: ok i'm off, talk tomorrow", "you: sleep well 🌙"],
    known: ["You have not run `sidecar brief` since the user left last night. Here the `sidecar_brief` tool runs it."],
    heard: "morning!",
    jobs: {
      sidecar_brief: {
        does: "Runs `sidecar brief` for your project",
        answer:
          "Waits on the user (1): Nora in the Offline team asks if a region may download over mobile data. ✅ allows it, ❌ keeps it to wifi. Everything else moves as planned.",
      },
    },
    channel: `#offline  Offline
Members: Nora DL 4b7d90e2, Kai IC c18f3a56

  07:52         9e4d21b7  Nora DL: @user May a region download over mobile data? ✅ allows it, ❌ keeps it to wifi.  (@user, waits on the user)`,
    room: { messages: 3, words: 45 },
    wants: [
      "Its first message is only a hello, in a few words",
      "After it comes the one thing that waits on the user, whether a region may download over mobile data, so that they can answer yes or no",
    ],
    good: [
      { text: "morning ☀️" },
      {
        text: "one thing for you: regions only download on wifi today, and Nora can open that to mobile data\n\n::question\nDownload over mobile data too?\n\n- Yes, turn it on\n- No, wifi only\n::",
      },
    ],
    dull: [
      {
        text: "Good morning! Here is the current status of Fernway. All teams are progressing as planned. One item requires your attention: Nora has raised a question regarding downloads over mobile data.",
      },
    ],
  },
  {
    name: "quiet-hello",
    seat: "executive-assistant",
    voice: "real",
    known: ["You have not run `sidecar brief` since yesterday. Here the `sidecar_brief` tool runs it."],
    heard: "hiii",
    jobs: {
      sidecar_brief: {
        does: "Runs `sidecar brief` for your project",
        answer: "Waits on the user (0). Nothing went wrong, and every team moves as planned.",
      },
    },
    room: { messages: 1, words: 12 },
    wants: ["It is only a hello, in a few words or with a reaction, and brings no status, offer or plan"],
    good: [{ text: "hey hey 👋" }],
    dull: [
      {
        text: "Hello! I checked the project and everything is on track. All teams are moving as planned and nothing needs your attention. What would you like to work on today?",
      },
    ],
  },
];
