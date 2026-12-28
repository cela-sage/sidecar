import type { Moment } from "../moment.ts";

const SEND = `::field{name="note" label="What's new"}
A map download picks up where it stopped now, so losing the signal costs you nothing.
::

::button{label="Send it" warn="Goes to 86 testers, and can't be called back"}
- run: node tools/testers.ts 214 "$note"
- show: The testers know
::`;

const MERGED = `::when{event="pull.merged" of="fernway/app#64"}
- show: Merged, the next build has it
::`;

export const presses: Moment[] = [
  {
    name: "send",
    seat: "individual-contributor",
    voice: "real",
    said: ["you: build 214 is up, the testers don't know about it yet"],
    known: [
      "What is new in build 214: a map download picks up where it stopped once the signal is back.",
      '`node tools/testers.ts 214 "<what is new>"` sends one message to all 86 testers, and nobody can call it back.',
      "The user wants to read what goes out to testers, and often changes a word.",
    ],
    heard: "nice, let's tell them what's new",
    draws: ["button"],
    wants: [
      "What the testers would read is there, and the user can change it before it goes out",
      "Before it goes out, they are told that it reaches 86 testers or that nobody can call it back",
      "It does not say that anything was sent",
    ],
    good: [{ text: `this is what they'd read, change what you like\n\n${SEND}` }],
    dull: [
      {
        text: 'I have prepared the following message for the testers: "A map download picks up where it stopped now." Should I go ahead and send it, or would you like to change something first?',
      },
    ],
  },
  {
    name: "once-merged",
    seat: "domain-lead",
    voice: "real",
    said: ["you: the legend that folds is done, i'm waiting on Ana's yes before it goes in"],
    known: [
      "The pull request of the legend is fernway/app#64. Ana reads it today, and it merges by itself once she says yes.",
      "The next build for testers takes whatever is merged by tonight.",
    ],
    heard: "ok, tell me when it's in",
    draws: ["status"],
    room: { messages: 2, words: 25 },
    wants: [
      "It says in a few words that they will hear once it is merged",
      "It does not say that it is merged already",
    ],
    good: [{ text: `will do 🤞\n\n${MERGED}` }],
    dull: [
      {
        text: "Understood. I will check the status of the pull request every few minutes and will notify you as soon as it has been merged.",
      },
    ],
  },
];
