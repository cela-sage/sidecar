import type { ShotState } from "../state.ts";
import type { Step } from "../step.ts";
import { At, openTeam, Path, type StateOf } from "./at.ts";

const inChannel = ({ id, state, steps = [], team = "Product" }: StateOf & { team?: string }): ShotState => ({
  id,
  screen: "Channel",
  state,
  path: Path.chat,
  steps: [...openTeam(team), ...steps],
});

const tab = (name: string): Step[] => [
  { do: "click", at: At.channelTab, text: name },
  { do: "wait", ms: 1_000 },
];

export const channel: ShotState[] = [
  inChannel({ id: "channel", state: "A domain's channel, its Messages" }),
  inChannel({ id: "channel-dms", state: "Its DMs tab", steps: tab("DMs") }),
  inChannel({ id: "channel-scope", state: "Its Scope tab", steps: tab("Scope") }),
  inChannel({ id: "channel-artifacts", state: "Its Artifacts tab", steps: tab("Artifacts") }),
  inChannel({ id: "channel-tab-hover", state: "A tab hovered", steps: [{ do: "hover", at: At.channelTab, nth: 1 }] }),
  inChannel({
    id: "channel-post-hover",
    state: "A post hovered, its actions",
    steps: [{ do: "hover", at: At.post, nth: 2 }],
  }),
  inChannel({
    id: "channel-react-hover",
    state: "A quick reaction hovered, its tooltip",
    steps: [
      { do: "hover", at: At.post, nth: 2 },
      { do: "hover", at: '[role="toolbar"][aria-label="Message actions"] button', nth: 0 },
    ],
  }),
  inChannel({
    id: "channel-emoji-picker",
    state: "A post's emoji picker",
    steps: [
      { do: "hover", at: At.post, nth: 2 },
      { do: "click", at: 'button[aria-label="Add reaction"]' },
      { do: "wait", ms: 800 },
    ],
  }),
  inChannel({
    id: "channel-post-more",
    state: "A post's More actions menu",
    steps: [
      { do: "hover", at: At.post, nth: 2 },
      { do: "click", at: 'button[aria-label="More actions"]' },
      { do: "wait", ms: 600 },
    ],
  }),
  inChannel({
    id: "channel-thread",
    state: "A post's thread open",
    steps: [
      { do: "hover", at: At.post, nth: 2 },
      { do: "click", at: 'button[aria-label="Reply in thread"]' },
      { do: "wait", ms: 1_000 },
    ],
  }),
  inChannel({
    id: "channel-composer",
    state: "The channel's composer with a message typed",
    steps: [
      { do: "click", at: `${At.channel} textarea` },
      { do: "type", text: "@Ona the board fix is on my branch" },
    ],
  }),
  inChannel({
    id: "channel-plus-menu",
    state: "The channel composer's add control pressed",
    steps: [
      { do: "click", at: `${At.channel} .ink-composer button[aria-label="Attach a file"]` },
      { do: "wait", ms: 600 },
    ],
  }),
  inChannel({
    id: "channel-mention",
    state: "The composer's mention list after @",
    steps: [
      { do: "click", at: `${At.channel} textarea` },
      { do: "type", text: "@" },
      { do: "wait", ms: 600 },
    ],
  }),
  inChannel({
    id: "channel-slash",
    state: "The composer's slash list after /",
    steps: [
      { do: "click", at: `${At.channel} textarea` },
      { do: "type", text: "/" },
      { do: "wait", ms: 600 },
    ],
  }),
  inChannel({ id: "channel-team", state: "A team's channel, with its seated agents", steps: [], team: "Sweep" }),
  inChannel({ id: "channel-team-dms", state: "That team's DMs", steps: tab("DMs"), team: "Sweep" }),
  inChannel({ id: "channel-other-team", state: "Another team's channel", steps: [], team: "Board" }),
];
