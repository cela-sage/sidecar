import { Seed, type ShotState } from "../state.ts";

export const view: ShotState[] = [
  {
    id: "board",
    screen: "Board",
    state: "The project's board",
    path: `/c/${Seed.conversation}`,
    steps: [
      { do: "click", at: 'nav[aria-label="Views"] button[aria-label="Board"]' },
      { do: "wait", ms: 1_500 },
    ],
  },
];
