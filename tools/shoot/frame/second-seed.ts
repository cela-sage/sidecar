import { SeedTwo, type ShotState } from "../state.ts";
import type { Step } from "../step.ts";
import { At, Path } from "./at.ts";

const pickMadong: Step[] = [
  { do: "click", at: At.project },
  { do: "click", at: '[aria-label="Projects"] [role="menuitemradio"]', text: "madong" },
  { do: "wait", ms: 800 },
];

// The second seed's states: Madong with two Chiefs of Staff, and a reply that mentions Nana's planning lead.
export const secondSeed: ShotState[] = [
  {
    id: "door-pick-two-chiefs",
    screen: "Door",
    seed: "two",
    state: "Who to ask open in Madong, with its Chief of Staff and an older one offline",
    path: Path.chat,
    steps: [...pickMadong, { do: "click", at: At.chief }, { do: "click", at: '[data-region="door-pick"]' }],
  },
  {
    id: "peek-other-project",
    screen: "Conversation",
    seed: "two",
    state: "A conversation's hover card for an agent of another project, with that project's mark",
    path: `/c/${SeedTwo.chief}`,
    steps: [
      { do: "hover", at: `.ink-tag[aria-label="${SeedTwo.peekTitle}"]` },
      { do: "wait", ms: 800 },
    ],
  },
  {
    id: "door-pick-older",
    screen: "Door",
    seed: "two",
    state: "Who to ask, the older Chief of Staff picked, then the pick opened again",
    path: Path.chat,
    steps: [
      ...pickMadong,
      { do: "click", at: At.chief },
      { do: "click", at: '[data-region="door-pick"]' },
      { do: "click", at: '[data-region="door-menu"] [role^="menuitem"]', text: "Madong's Chief of Staff in November" },
      { do: "wait", ms: 800 },
      { do: "click", at: '[data-region="door-pick"]' },
      { do: "wait", ms: 600 },
    ],
  },
];
