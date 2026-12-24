import { At as BoardAt } from "../board/at.ts";
import type { ShotState } from "../state.ts";
import { At, Path } from "./at.ts";

const call = { do: "press", key: "Mod+K" } as const;

export const chief: ShotState[] = [
  {
    id: "chief-chat",
    screen: "Chief of Staff",
    state: "Its chat, opened from the sidebar, with what needs you as its newest message",
    path: Path.chat,
    steps: [
      { do: "click", at: At.chief },
      { do: "wait", ms: 1_500 },
    ],
  },
  {
    id: "chief-need-hover",
    screen: "Chief of Staff",
    state: "A line of what needs you, hovered",
    path: Path.chat,
    steps: [
      { do: "click", at: At.chief },
      { do: "wait", ms: 1_500 },
      { do: "hover", at: `${At.news} button.head`, nth: 0 },
    ],
  },
  {
    id: "called",
    screen: "Chief of Staff",
    state: "⌘K over a conversation, so the prompt at the foot is Chief of Staff's",
    path: Path.chat,
    steps: [call, { do: "wait", ms: 600 }],
  },
  {
    id: "called-typed",
    screen: "Chief of Staff",
    state: "⌘K, then a line typed",
    path: Path.chat,
    steps: [call, { do: "wait", ms: 600 }, { do: "type", text: "Who is on the board fix?" }],
  },
  {
    id: "called-mention",
    screen: "Chief of Staff",
    state: "⌘K, then an at sign, the list open inside the prompt",
    path: Path.chat,
    steps: [call, { do: "wait", ms: 600 }, { do: "type", text: "@" }, { do: "wait", ms: 400 }],
  },
  {
    id: "called-left",
    screen: "Chief of Staff",
    state: "⌘K, then esc, so the prompt is the conversation's again",
    path: Path.chat,
    steps: [call, { do: "wait", ms: 600 }, { do: "press", key: "Escape" }],
  },
  {
    id: "called-channel",
    screen: "Chief of Staff",
    state: "⌘K over a channel",
    path: Path.chat,
    steps: [{ do: "click", at: BoardAt.treeName, text: "Product" }, { do: "wait", ms: 1_500 }, call],
  },
];
