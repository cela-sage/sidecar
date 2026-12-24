import { SeedTwo, type ShotState } from "../state.ts";

// The second seed's reply names another project's lead.
export const secondSeed: ShotState[] = [
  {
    id: "tag-other-project",
    screen: "Conversation",
    seed: "two",
    state: "An agent of another project named in a reply, its tag hovered",
    path: `/c/${SeedTwo.chief}`,
    steps: [
      { do: "hover", at: `.ink-tag[aria-label="${SeedTwo.namedTitle}"]` },
      { do: "wait", ms: 800 },
    ],
  },
];
