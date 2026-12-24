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

const beside = (name: string): Step[] => [
  { do: "click", at: `${At.channel} button[aria-label="More"]` },
  { do: "wait", ms: 400 },
  { do: "click", at: At.menuRow, text: name },
  { do: "wait", ms: 1_000 },
];

const thread: Step[] = [
  { do: "click", at: `${At.post} .replies`, nth: 0 },
  { do: "wait", ms: 1_000 },
];

const picker: Step[] = [
  { do: "hover", at: At.post, nth: 1 },
  { do: "click", at: `${At.post} button[aria-label="Another reaction"]`, nth: 1 },
  { do: "wait", ms: 800 },
];

const typed = (text: string): Step[] => [
  { do: "click", at: At.channelBox },
  { do: "type", text },
  { do: "wait", ms: 600 },
];

export const channel: ShotState[] = [
  inChannel({ id: "channel", state: "A domain's channel, its threads" }),
  inChannel({ id: "channel-team", state: "A team's channel", team: "Sweep" }),
  inChannel({ id: "channel-other-team", state: "Another team's channel", team: "Board" }),
  inChannel({ id: "channel-thread", state: "A thread open on the right", steps: thread }),
  inChannel({
    id: "channel-thread-left",
    state: "A thread open, then esc back to the channel",
    steps: [...thread, { do: "press", key: "Escape" }],
  }),
  inChannel({ id: "channel-between", state: "Between agents open on the right", steps: beside("Between agents") }),
  inChannel({ id: "channel-document", state: "Its Document open on the right", steps: beside("Document") }),
  inChannel({
    id: "channel-made",
    state: "What they made open on the right",
    steps: [
      { do: "click", at: `${At.channel} button[aria-label="What they made"]` },
      { do: "wait", ms: 1_000 },
    ],
  }),
  inChannel({
    id: "channel-people",
    state: "Who is here, opened from the faces",
    steps: [
      { do: "click", at: `${At.channel} button[aria-label="Who is here"]` },
      { do: "wait", ms: 400 },
    ],
  }),
  inChannel({
    id: "channel-post-hover",
    state: "A post hovered, its reactions at hand",
    steps: [{ do: "hover", at: At.post, nth: 1 }],
  }),
  inChannel({ id: "channel-emoji-picker", state: "A post's emoji picker", steps: picker }),
  inChannel({
    id: "channel-emoji-typed",
    state: "A post's emoji picker, typed into as it opens",
    steps: [...picker, { do: "type", text: "tada" }, { do: "wait", ms: 400 }],
  }),
  inChannel({
    id: "channel-typed",
    state: "The channel's prompt with a message typed",
    steps: typed("@Ona the board fix is on my branch"),
  }),
  inChannel({ id: "channel-mention", state: "The prompt's list after @", steps: typed("@") }),
  inChannel({ id: "channel-slash", state: "The prompt's list after /", steps: typed("/") }),
  inChannel({
    id: "channel-plus",
    state: "The prompt's + pressed",
    steps: [
      { do: "click", at: `${At.channelPrompt} button[aria-label="Add to your message"]` },
      { do: "wait", ms: 600 },
    ],
  }),
];
