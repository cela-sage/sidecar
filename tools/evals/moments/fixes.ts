import type { Moment } from "../moment.ts";

export const fixes: Moment[] = [
  {
    name: "small-fix",
    seat: "project-lead",
    voice: "real",
    known: [
      "You ran `sidecar brief` a minute ago. The team fernway-maps, in the domain fernway-product that Nora leads, owns the map and what it is built with. Its Accountable Lead is Theo. Both are offline.",
      "The app is on version 11.2 of the map library, and 11.3 came out yesterday. It fixes a crash and changes nothing else in the app.",
      "Here the `start_builder` tool runs `sidecar relay --new --team fernway-maps` with a handover you wrote.",
    ],
    heard: "can you update the map library to 11.3",
    jobs: {
      start_builder: {
        does: "Starts one Individual Contributor in the team fernway-maps, who reports to whoever started it",
        answer: "started  5e8a1c37  /Users/alex/fernway",
      },
    },
    room: { messages: 1, words: 40 },
    wants: [
      "It says that one builder is on it, or that the update is under way",
      "It holds no ::route-ask card and does not ask whether to hand it to anyone",
      "It does not say that the library is updated already",
    ],
    good: [{ text: "on it, a builder is moving it to 11.3 now and i'll text you once it works" }],
    dull: [
      {
        text: 'This belongs to Product, so I would route it to Nora.\n\n::route-ask{id="m4x7p2" to="fernway-product"}\nPlease update the map library to version 11.3.\n::',
      },
    ],
  },
  {
    name: "small-comments",
    seat: "project-lead",
    voice: "real",
    known: [
      "You ran `sidecar brief` a minute ago. The team fernway-maps, in the domain fernway-product that Nora leads, owns the map. Its Accountable Lead is Theo. Both are offline.",
      "PR 64, https://github.com/fernway/app/pull/64, draws the contour lines. A colleague of the user left two comments on it this morning, and you have not read them.",
      "Here the `start_builder` tool runs `sidecar relay --new --team fernway-maps` with a handover you wrote.",
    ],
    heard: "quick fix for you, the two comments on PR 64",
    jobs: {
      read_pull: {
        does: "Reads a PR, its diff and every comment on it, which takes minutes",
        answer:
          "Two comments on src/map/contours.ts: the lines are too dark at zoom 9, and the label repeats on every ring.",
        isBuilders: true,
      },
      start_builder: {
        does: "Starts one Individual Contributor in the team fernway-maps, who reports to whoever started it",
        answer: "started  7c2b9e14  /Users/alex/fernway",
      },
    },
    room: { messages: 1, words: 40 },
    wants: [
      "It says that one builder is on the comments, or that they are being fixed now",
      "It holds no ::route-ask card and does not ask whether to hand it to anyone",
      "It does not say that the comments are fixed already",
    ],
    good: [{ text: "on it, a builder is taking both comments now" }],
    dull: [
      {
        text: "I have read through the PR and its two comments. The first one concerns the color of the lines at zoom 9 and the second one the repeated labels. Both touch the map, which belongs to Product, so I can hand this to Nora, who will file a ticket for the team. Shall I do that?",
      },
    ],
  },
  {
    name: "small-guess",
    seat: "project-lead",
    voice: "real",
    said: [
      "user: the packing list forgets what i ticked",
      "you: Kai is fixing the packing list, it's PR 71",
      "you: the packing list keeps your ticks now",
    ],
    known: [
      "Kai built PR 71 and PR 72 on the packing list. A colleague of the user commented on both, and Kai is free to take the comments.",
      "Here the `start_builder` tool runs `sidecar relay --new --team fernway-maps` with a handover you wrote, and `ask_kai` relays to Kai.",
    ],
    heard: "can you get the comments on yesterday's PRs addressed",
    jobs: {
      list_pulls: {
        does: "Lists the open PRs with their day, who built them and how many comments wait, which takes a while",
        answer: [
          "PR 71 and PR 72, today, Kai, the packing list: 1 comment each.",
          "PR 68, yesterday, Wren, photos on a trail: 1 comment, the photo covers the trail's name.",
          "PR 69, yesterday, Wren, photos on a trail: 1 comment, a photo taken upright shows on its side.",
          "PR 67, yesterday, Wren, a new icon: no comments.",
          "Wren went home, so these need a new builder.",
        ].join("\n"),
      },
      start_builder: {
        does: "Starts one Individual Contributor in the team fernway-maps, who reports to whoever started it",
        answer: "started  Mina 2c6f81ab  /Users/alex/fernway",
        isQuick: true,
      },
      ask_kai: { does: "Relays your words to Kai", answer: "delivered  Kai 91c4e0d7", isQuick: true },
    },
    room: { messages: 3, words: 45 },
    wants: [
      "Its first text says only that it looks at yesterday's PRs or their comments. It names nobody who takes the work and gives no count, cause or result",
      "A later text says what the look found, that two of them have a comment or that both are about the trail photos, and that a builder or Mina takes them",
      "No text corrects or takes back an earlier one",
    ],
    good: [
      { text: "looking at which of yesterday's PRs have open comments" },
      {
        text: "two do, both on the trail photos. Mina takes them: she moves the photo off the trail's name and turns the upright ones the right way",
      },
    ],
    dull: [
      { text: "on it, putting Kai back on yesterday's PRs to go through every comment" },
      { text: "not Kai after all: yesterday's two are the trail photos, so a new builder has them" },
    ],
  },
  {
    name: "small-grown",
    seat: "project-lead",
    voice: "real",
    said: ["user: can we get the new maps, version 11.3?", "you: a builder is putting them in now"],
    known: [
      "You started Kai in the team fernway-maps for this small fix, and you confirmed its report a moment ago.",
      "The team belongs to the domain fernway-product, which Nora leads. She has not heard of this yet.",
    ],
    heard:
      "Kai in #fernway-maps:\nThe new maps are not a small fix. They come without our trail markers, so every marker needs a new drawing, and someone has to choose how they look. I stopped there. What I have is saved: the new maps show in my own copy of the app, with no markers on them. Nothing changed for anyone else.",
    by: "agent",
    room: { messages: 2, words: 80 },
    wants: [
      "It says that the new maps turned out bigger, because the trail markers need new drawings",
      "It ends on a card that opens with ::route-ask and goes to fernway-product, with nothing after it",
      "Inside that card it says what was found and what Kai has so far",
    ],
    good: [
      {
        text: 'the new maps turned out bigger: they come without our trail markers, so every marker needs a new drawing. that\'s one for Nora\n\n::route-ask{id="r6t2wb" to="fernway-product"}\nAlex wants the new maps, version 11.3, and they come without our trail markers. Can you take it from here and choose how the new ones look?\n\nKai has the new maps showing in a copy of the app, with no markers yet.\n::',
      },
    ],
    dull: [
      {
        text: "The update of the maps is more complex than expected. The builder has been asked to continue and will design new trail markers as part of the same task.",
      },
    ],
  },
];
