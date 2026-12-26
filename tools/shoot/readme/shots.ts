import type { ShotState } from "../state.ts";

const LEAD = "/c/fe110002";
// Every domain opens in the tree, which otherwise opens only the one of the conversation in front.
const storage = {
  "sc:project": "fernway",
  "sc:org-folds": JSON.stringify({ "domain:fernway-engineering": true, "domain:fernway-marketing": true }),
};

const state = (shot: Omit<ShotState, "storage"> & Partial<Pick<ShotState, "storage">>): ShotState => ({
  ...shot,
  storage: { ...storage, ...shot.storage },
});

const team = (name: string, note: string) => ({ id: name, name, note, rule: `# ${name}\n\n**Owns:** ${note}.\n` });

const folders = ["/Users/alex/fernway/app", "/Users/alex/fernway/api", "/Users/alex/fernway/website"];
// The New project flow keeps its draft in the browser, so a chart that is up needs no folder read and no model.
const draft = {
  folders,
  name: "Fernway",
  token: "FW",
  isNamed: true,
  isTokened: true,
  icon: "map",
  counted: folders,
  domains: [
    {
      ...team("Product", "what hikers see and do"),
      color: "orchid",
      folders: folders.slice(0, 1),
      lead: "Nora",
      teams: [
        team("Maps", "the map itself: layers, contours and routes drawn on it"),
        team("Trips", "planning a hike, sharing it and packing for it"),
        team("Offline", "regions kept on the phone for hikes with no signal"),
      ],
    },
    {
      ...team("Engineering", "what runs under the app"),
      color: "sky",
      folders: folders.slice(1, 2),
      lead: "Mara",
      teams: [
        team("Sync", "trips and tracks kept the same on every device"),
        team("Platform", "builds, crash reports and releases"),
      ],
    },
    {
      ...team("Marketing", "how hikers find Fernway"),
      color: "pink",
      folders: folders.slice(2, 3),
      lead: "Lina",
      teams: [team("Website", "fernway.app, its pages and the launch emails")],
    },
  ],
  cut: [],
  isAwaiting: false,
  proposed: {},
  step: "chart",
  summary: "Trail maps for hikers, on the phone and the web.",
  rule: "# Fernway\n\n**Owns:** trail maps for hikers, on the phone and the web.\n",
  isRuleTyped: false,
  suggestions: [],
  talk: [],
};

export const readme: ShotState[] = [
  state({
    id: "new-project",
    state: "The New project flow with Fernway's domains and teams up",
    path: LEAD,
    storage: { "sc:project-draft-voices": JSON.stringify(draft) },
    steps: [
      { do: "click", at: '[data-region="side-top"] [aria-haspopup="menu"]' },
      { do: "click", at: '[role="menuitem"]', text: "New project" },
      { do: "wait", ms: 4_000 },
    ],
  }),
  state({
    id: "chief-of-staff",
    state: "⌘K over Nora's chat, with Chief of Staff's answer over the prompt",
    path: LEAD,
    steps: [
      { do: "press", key: "Mod+K" },
      { do: "wait", ms: 1_000 },
    ],
  }),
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
    id: "waits-for-you",
    state: "Juno's chat with what waits on the user",
    path: LEAD,
    steps: [
      { do: "click", at: '[data-region="lead-place"]' },
      { do: "wait", ms: 1_000 },
    ],
  }),
];
