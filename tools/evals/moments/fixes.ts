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
