import type { ShotState } from "../state.ts";

const LEAD = "/c/fe110002";
// Every domain opens in the tree, which otherwise opens only the one of the conversation in front.
const storage = {
  "sc:project": "fernway",
  "sc:org-folds": JSON.stringify({ "domain:fernway-engineering": true, "domain:fernway-marketing": true }),
};

const state = (shot: Omit<ShotState, "screen" | "seed" | "storage">): ShotState => ({
  ...shot,
  screen: "README",
  seed: "readme",
  storage,
});

export const readme: ShotState[] = [
  state({ id: "org-tree", state: "Fernway's domains and teams in the tree, beside its Product lead", path: LEAD }),
  state({
    id: "channel",
    state: "The Maps channel with a post's thread open",
    path: LEAD,
    steps: [
      { do: "click", at: '[data-region="workspace-tree"] .name', text: "Maps" },
      { do: "wait", ms: 1_500 },
      { do: "hover", at: '[data-region="channel-front"] [data-post="fe11a013"]' },
      { do: "click", at: '[data-region="channel-front"] [data-post="fe11a013"] button[aria-label="Reply in thread"]' },
      { do: "wait", ms: 1_000 },
      { do: "hover", at: '[data-region="channel-front"] textarea' },
    ],
  }),
  state({
    id: "board",
    state: "Fernway's ticket board",
    path: LEAD,
    steps: [
      { do: "click", at: 'nav[aria-label="Views"] button[aria-label="Board"]' },
      { do: "wait", ms: 1_500 },
    ],
  }),
  state({
    id: "artifacts",
    state: "A ticket's page open with its comment threads",
    path: `${LEAD}?artifact=snap-a-drawn-route-to-the-trail`,
    steps: [
      { do: "click", at: '[data-region="artifact-sheet"] button[aria-label="Open, copy and fullscreen"]' },
      { do: "click", at: '[role="menuitem"], .ink-menu__item', text: "Fullscreen" },
      { do: "wait", ms: 2_000 },
    ],
  }),
  state({
    id: "knock",
    state: "The Chief of Staff's panel with Nora's @boss raise",
    path: LEAD,
    steps: [
      { do: "click", at: ".ink-titlebar__chief" },
      { do: "wait", ms: 1_000 },
    ],
  }),
];
