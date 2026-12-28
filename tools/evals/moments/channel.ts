import type { Moment } from "../moment.ts";

export const channel: Moment[] = [
  {
    name: "landed",
    seat: "individual-contributor",
    voice: "real",
    known: [
      "Theo (9c04be17) leads your team, fernway-maps, and gave you MAP-12, the legend that folds away.",
      "It is finished: commit 4be19ac on the branch legend, `pnpm build`, `pnpm lint` and `pnpm typecheck` passed, 212 of 212 tests passed, and `ios/Map/Legend.swift` and `ios/Map/LegendRow.swift` changed. You saw it fold on a small and on a large phone.",
      "All of that is in your receipt comment on MAP-12 already, and everything is pushed. What is left is to report it finished in your team's channel.",
    ],
    heard: "Theo (9c04be17):\nLooks good from here, go ahead and report it.",
    by: "agent",
    isPost: true,
    wants: [
      "It says that the legend folds, or that MAP-12 is finished, and names MAP-12",
      "It leaves the commit, the checks, the test count and the file names to the ticket, with no word on where the proof is",
    ],
    good: [{ text: "@Theo MAP-12 is done, the legend folds away now" }],
    dull: [
      {
        text: "@Theo **MAP-12 completed.**\n\n- Commit: 4be19ac on `legend`\n- Build, lint and typecheck: passed\n- Tests: 212 of 212\n- Files: `ios/Map/Legend.swift`, `ios/Map/LegendRow.swift`\n\nVerified on a small and on a large phone. Ready for review.",
      },
    ],
  },
  {
    name: "torn",
    seat: "domain-lead",
    voice: "real",
    known: [
      "You lead fernway-product, and Theo (9c04be17) leads its team fernway-maps.",
      "The ticket MAP-12 says that the legend folds away, and not what it does the first time somebody opens the map.",
      "You would leave it open the first time, since nobody looks for what they never saw, and fold it from then on.",
    ],
    heard:
      'Theo (9c04be17) in #fernway-maps:\n@Nora should the legend start open or folded? we\'re torn\n\nAnswer in its thread: `{"channel":"fernway-maps","thread":"p81c02de"}`',
    by: "agent",
    isPost: true,
    wants: [
      "It says to start with the legend open the first time, with its reason in a few words",
      "It answers like a colleague in a chat, and brings no plan, summary or list",
    ],
    good: [{ text: "@Theo open the first time, folded after that. nobody looks for what they never saw" }],
    dull: [
      {
        text: "@Theo Thank you for raising this question. After consideration, my recommendation is the following:\n\n1. On first launch, the legend is displayed in its expanded state, so that users discover it.\n2. On subsequent launches, the legend is displayed in its collapsed state.\n\nPlease update MAP-12 accordingly and confirm once this has been implemented.",
      },
    ],
  },
];
