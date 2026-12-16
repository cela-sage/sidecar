import type { ShotState } from "../state.ts";
import { At, openTeam, Path } from "./at.ts";

const inChannel = (id: string, state: string, steps: ShotState["steps"] = [], team = "Sweep"): ShotState => ({
  id,
  screen: "Channel",
  state,
  path: Path.chat,
  steps: [...openTeam(team), ...steps],
});

const tab = (name: string): ShotState["steps"] => [
  { do: "click", at: At.channelTab, text: name },
  { do: "wait", ms: 1_000 },
];

export const channel: ShotState[] = [
  inChannel("channel", "A team's channel, its Messages"),
  inChannel("channel-dms", "Its DMs tab", tab("DMs")),
  inChannel("channel-scope", "Its Scope tab", tab("Scope")),
  inChannel("channel-artifacts", "Its Artifacts tab", tab("Artifacts")),
  inChannel("channel-tab-hover", "A tab hovered", [{ do: "hover", at: At.channelTab, nth: 1 }]),
  inChannel("channel-board-hover", "The Board button hovered, its tooltip", [
    { do: "hover", at: `${At.channel} button[aria-label="Board"]` },
  ]),
  inChannel("channel-post-hover", "A post hovered, its actions", [{ do: "hover", at: At.post, nth: 2 }]),
  inChannel("channel-react-hover", "A quick reaction hovered, its tooltip", [
    { do: "hover", at: At.post, nth: 2 },
    { do: "hover", at: '[role="toolbar"][aria-label="Message actions"] button', nth: 0 },
  ]),
  inChannel("channel-emoji-picker", "A post's emoji picker", [
    { do: "hover", at: At.post, nth: 2 },
    { do: "click", at: 'button[aria-label="Add reaction"]' },
    { do: "wait", ms: 800 },
  ]),
  inChannel("channel-post-more", "A post's More actions menu", [
    { do: "hover", at: At.post, nth: 2 },
    { do: "click", at: 'button[aria-label="More actions"]' },
    { do: "wait", ms: 600 },
  ]),
  inChannel("channel-thread", "A post's thread open", [
    { do: "hover", at: At.post, nth: 2 },
    { do: "click", at: 'button[aria-label="Reply in thread"]' },
    { do: "wait", ms: 1_000 },
  ]),
  inChannel("channel-composer", "The channel's composer with a message typed", [
    { do: "click", at: `${At.channel} textarea` },
    { do: "type", text: "@Ona the board fix is on my branch" },
  ]),
  inChannel("channel-mention", "The composer's mention list after @", [
    { do: "click", at: `${At.channel} textarea` },
    { do: "type", text: "@" },
    { do: "wait", ms: 600 },
  ]),
  inChannel("channel-slash", "The composer's slash list after /", [
    { do: "click", at: `${At.channel} textarea` },
    { do: "type", text: "/" },
    { do: "wait", ms: 600 },
  ]),
  inChannel("channel-domain", "A domain's channel", [], "Product"),
  inChannel("channel-domain-dms", "A domain's DMs", tab("DMs"), "Product"),
  inChannel("channel-other-team", "Another team's channel", [], "Board"),
];
