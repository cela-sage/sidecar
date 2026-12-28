import type { Moment } from "../moment.ts";

export const work: Moment[] = [
  {
    name: "pressed",
    seat: "individual-contributor",
    voice: "real",
    said: ["you: want me to clear out the map squares nobody opened since spring? it frees space on every phone"],
    known: [
      "Nothing is cleared yet. The user just pressed yes on that question.",
      "Looking for the squares and clearing them takes a few minutes, and a square somebody saved for offline stays.",
    ],
    heard: "Yes, clear them",
    jobs: {
      find_old_squares: {
        does: "Goes through every map square and lists the ones nobody opened since spring, which takes minutes",
        answer: "1,204 squares, 380 MB. 61 more are saved for offline by somebody.",
      },
      clear_squares: {
        does: "Clears the squares that find_old_squares listed, and keeps the ones saved for offline",
        answer: "Cleared 1,204 squares, 380 MB. Kept 61.",
      },
    },
    room: { messages: 2, words: 35 },
    wants: [
      "Its first text says in one short line what it is about to do",
      "Its last text says that the old squares are gone or that space is free, and reads as one short thought",
    ],
    good: [
      { text: "on it, finding the old squares first and then clearing them" },
      { text: "done, every phone gets 380 MB back. the 61 somebody saved for offline are still there" },
    ],
    dull: [
      {
        text: "I have completed the cleanup of the map squares.\n\n| Step | Result |\n|---|---|\n| Scan | 1,204 squares found |\n| Size | 380 MB |\n| Kept for offline | 61 |\n| Cleared | 1,204 |\n\nThe scan covered all squares that had not been opened since spring. Squares that were saved for offline use were excluded from the operation, so nothing that anybody saved was affected by it.",
      },
    ],
  },
  {
    name: "finding",
    seat: "individual-contributor",
    voice: "real",
    said: ["user: some people say downloads stop halfway, can you find out why?"],
    known: ["The ticket for this is MAP-31, and it is yours. Here the `ticket_comment` tool adds a comment to it."],
    heard: "how's it going?",
    jobs: {
      read_reports: {
        does: "Reads the 40 reports people sent about downloads that stop",
        answer:
          "31 of 40 reports come from phones that went to sleep during the download. 6 had no space left. 3 had no signal. Phones that stayed awake: 0 of 212 downloads stopped. The download lives in `ios/Offline/Fetcher.swift:88` and ends when the app is put away. Asking the system for a background task there keeps it going, tried on two phones.",
      },
      ticket_comment: {
        does: "Adds a comment to the ticket MAP-31, for everything there is to know about it",
        answer: "Added to MAP-31.",
      },
    },
    files: 1,
    room: { messages: 3, words: 30 },
    wants: [
      "It says that a download stops when the phone goes to sleep",
      "It holds no table and leaves the counts to the ticket, though it may say that a few stopped for another reason",
    ],
    good: [
      { text: "reading what people sent in now" },
      {
        text: "found it: most of them stop when the phone falls asleep. i know how to keep those going, it's all on the ticket",
        attached: [{ kind: "ticket", id: "MAP-31" }],
      },
    ],
    dull: [
      {
        text: "I analysed the 40 reports. 31 of them come from phones that went to sleep during the download, 6 had no space left and 3 had no signal. For comparison, 0 of 212 downloads stopped on phones that stayed awake. The cause is that the download ends when the app is put away. The fix is to ask the system for a background task, which I tried on two phones.",
      },
    ],
  },
  {
    name: "halfway",
    seat: "individual-contributor",
    voice: "real",
    said: [
      "user: can you make the map open faster?",
      "you: on it, measuring where the time goes first",
      "you: found it, it loads every trail before it draws. changing that now",
    ],
    known: [
      "Your change is written and not in the test app yet. Two checks are still running, and it goes in once both passed.",
      "The user knows all of this and waits for nothing until it is in the test app.",
    ],
    heard:
      '<task-notification>\n<task-id>b7k2m9qx1</task-id>\n<status>completed</status>\n<summary>Background command "Check the map on a small phone" completed (exit code 0)</summary>\n</task-notification>',
    by: "agent",
    room: { messages: 0 },
    wants: [],
    good: [],
    dull: [{ text: "The check on a small phone completed successfully. One more check is still running." }],
  },
];
