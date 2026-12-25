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
  state({ id: "org-tree", state: "The chat with Fernway's Product lead, beside the sidebar", path: LEAD }),
  state({
    id: "channel",
    state: "The Maps channel with a post's thread open",
    path: LEAD,
    steps: [
      { do: "click", at: '[data-region="workspace-tree"] .name', text: "Maps" },
      { do: "wait", ms: 1_500 },
      { do: "click", at: '[data-region="channel-front"] [data-post="fe11a013"] .replies' },
      { do: "wait", ms: 1_000 },
      { do: "hover", at: '[data-region="channel-prompt"] textarea' },
    ],
  }),
  state({
    id: "board",
    state: "Fernway's ticket board",
    path: LEAD,
    steps: [
      { do: "click", at: '[data-region="board-place"] .open' },
      { do: "wait", ms: 1_500 },
    ],
  }),
  state({
    id: "artifacts",
    state: "A ticket's page filling the window, with a comment",
    path: `${LEAD}?artifact=snap-a-drawn-route-to-the-trail`,
    steps: [
      { do: "click", at: '[data-region="face-head"] button[aria-label="Fullscreen"]' },
      { do: "hover", at: '[data-region="gutter-markers"] .perch-note' },
      { do: "wait", ms: 2_000 },
    ],
  }),
  state({
    id: "knock",
    state: "Chief of Staff's chat with Nora's question",
    path: LEAD,
    steps: [
      { do: "click", at: '[data-region="chief-place"]' },
      { do: "wait", ms: 1_000 },
    ],
  }),
];
