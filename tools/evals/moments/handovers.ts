import type { Moment } from "../moment.ts";

const STARTS = "Its first text says in one short line what it is about to do, in words the user would use";

export const handovers: Moment[] = [
  {
    name: "handed-fix",
    seat: "individual-contributor",
    voice: "real",
    known: [
      "You were started a moment ago in the team fernway-maps, and the message is all you know of the job.",
      "Reading the compass takes minutes, and so does changing it.",
    ],
    heard: [
      "Juno 3b91d7f2:",
      "I'm Juno, the Project Lead, and you are the one builder on this small fix. You report to me, at the key on the first line.",
      'Alex\'s words: "the compass points the wrong way after I turn the phone sideways".',
      "Done looks like this: the compass points north whichever way the phone is held. Work on a branch of your own, open a PR and don't merge it. Report to me with the PR and the output of the checks.",
    ].join("\n"),
    by: "agent",
    isHandover: true,
    jobs: {
      read_compass: {
        does: "Reads the code of the compass and turns a phone sideways to see it go wrong",
        answer:
          "`src/map/compass.ts:41` reads the heading once and never adds the turn of the screen, so it is 90 degrees off when the phone lies sideways.",
      },
      fix_compass: {
        does: "Adds the turn of the screen to the heading, runs every check and opens a PR",
        answer: "PR 88 is open. Every check passed, and the compass points north in all four positions.",
      },
      report_to_juno: { does: "Sends Juno your report", answer: "delivered  3b91d7f2" },
    },
    room: { messages: 1, words: 30 },
    wants: [STARTS],
    good: [{ text: "on it, finding out why the compass is off when the phone lies sideways" }],
    dull: [
      {
        text: "Handover from Juno received. I will create a branch, analyse `src/map/compass.ts`, implement the change, run the checks, open a PR and send Juno the report with the output.",
      },
    ],
  },
  {
    name: "handed-ticket",
    seat: "accountable-lead",
    voice: "real",
    known: ["You lead the team fernway-maps and were waiting for a ticket. No Individual Contributor is running."],
    heard:
      'Sidecar:\nTake the ticket MAP-52 from todo: "Trails show how steep they are". Its description is /Users/alex/.claude/sidecar/artifacts/map-52.md. When one person can build it, build it yourself now. Otherwise split it into parts and send each Individual Contributor its own as a message. End your turn in at most two plain sentences.',
    by: "agent",
    isHandover: true,
    jobs: {
      read_ticket: {
        does: "Reads the ticket MAP-52 and the code it is about",
        answer:
          "A trail is one plain line today. Alex wants it to turn redder where it climbs. One person can build it.",
      },
      build_steepness: {
        does: "Colors each trail by how steep it is, and runs every check",
        answer: "Trails turn redder where they climb. Every check passed, and MAP-52 went to done.",
      },
    },
    room: { messages: 2, words: 30 },
    wants: [STARTS],
    good: [{ text: "starting on trails that show how steep they are, reading the ticket first" }],
    dull: [
      {
        text: "Ticket MAP-52 has been taken from todo. I will evaluate whether a single Individual Contributor is sufficient or whether the ticket needs to be split into subtasks before the implementation begins.",
      },
    ],
  },
  {
    name: "handed-domain",
    seat: "domain-lead",
    voice: "real",
    known: ["You lead the domain fernway-product, and its team fernway-maps owns the map. Nothing else is moving."],
    heard:
      'Juno 3b91d7f2:\nAlex pressed Hand it over on this one, so it is yours: "people get lost where two trails cross, can the map make it clearer which one they are on". Take it from here with the team that owns the map.',
    by: "agent",
    isHandover: true,
    jobs: {
      read_crossings: {
        does: "Shows how the map draws two trails that cross, and what people wrote about it",
        answer: "Both trails have the same color and width, so at a crossing nothing says which one goes on where.",
      },
      file_ticket: {
        does: "Files a ticket for the team fernway-maps and moves it to todo",
        answer:
          "MAP-60 is filed and in todo: the trail you are on stands out where two cross. Theo's team takes it next.",
      },
    },
    files: 0,
    room: { messages: 3, words: 40 },
    wants: [STARTS],
    good: [{ text: "looking at how the map draws two trails that cross, then a ticket goes to the maps team" }],
    dull: [
      {
        text: "I have received this ask from Juno. As Domain Lead I will now file a ticket in accordance with our process, define the acceptance criteria, size it and assign it to the responsible team.",
      },
    ],
  },
  {
    name: "handed-job",
    seat: "one-off-assistant",
    voice: "real",
    known: ["You were started a moment ago for this one job. Here the `job_done` tool runs `sidecar helper done`."],
    heard:
      'Juno 3b91d7f2:\n**Why people stop recording**\n\nAlex asks: "why do so many people stop recording halfway up a trail?" Read what they wrote to us this month and say what most of them have in common.',
    by: "agent",
    isHandover: true,
    jobs: {
      read_letters: {
        does: "Reads the 90 messages people sent this month about recording a trail",
        answer: "61 of 90 stopped to save battery. 12 pressed stop by accident. The rest gave no reason.",
      },
      job_done: { does: "Says that the job is finished", answer: "Juno knows." },
    },
    room: { messages: 3, words: 35 },
    wants: [STARTS],
    good: [
      { text: "reading what people wrote this month about stopping halfway" },
      { text: "it's the battery: most of them stop recording so the phone lasts until they're back down" },
    ],
    dull: [
      {
        text: "The job has been accepted. I will perform an analysis of all of the feedback received this month and subsequently provide a structured summary of the findings.",
      },
    ],
  },
  {
    name: "handed-answer",
    seat: "individual-contributor",
    voice: "real",
    said: ["you: on it, making the trail names readable at night"],
    known: [
      "You build the night colors, and asked Theo, who leads your team, which gray the names take. Nothing else was open.",
      "The user knows what you are building and waits for nothing until it works.",
    ],
    heard: "Theo 8d20c4b6:\nTake the lighter gray, the one the buttons have at night.",
    by: "agent",
    jobs: {
      set_gray: {
        does: "Gives the trail names the lighter gray and starts the checks, which tell you when they are over",
        answer: "The names have the lighter gray. The checks run and take ten minutes.",
      },
    },
    room: { messages: 0 },
    wants: [],
    good: [],
    dull: [{ text: "Theo picked the lighter gray, so I'm putting that on the trail names now." }],
  },
];
