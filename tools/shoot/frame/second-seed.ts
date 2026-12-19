import { SeedTwo, type ShotState } from "../state.ts";
import type { Step } from "../step.ts";
import { At, Path } from "./at.ts";

const pickChiefsProject: Step[] = [
  { do: "click", at: At.project },
  { do: "click", at: '[aria-label="Projects"] [role="menuitemradio"]', nth: 3 },
  { do: "wait", ms: 800 },
];

// The second seed's states: its fourth project with two Chiefs of Staff, the older offline so second in Who to ask, and a reply naming another project's lead.
export const secondSeed: ShotState[] = [
  {
    id: "door-pick-two-chiefs",
    screen: "Door",
    seed: "two",
    state: "Who to ask open on a project with its Chief of Staff and an older one offline",
    path: Path.chat,
    steps: [...pickChiefsProject, { do: "click", at: At.chief }, { do: "click", at: '[data-region="door-pick"]' }],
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
      ...pickChiefsProject,
      { do: "click", at: At.chief },
      { do: "click", at: '[data-region="door-pick"]' },
      { do: "click", at: '[data-region="door-menu"] [role^="menuitem"]', nth: 1 },
      { do: "wait", ms: 800 },
      { do: "click", at: '[data-region="door-pick"]' },
      { do: "wait", ms: 600 },
    ],
  },
];
