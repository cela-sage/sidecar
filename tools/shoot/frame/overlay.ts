import { At as ChatAt } from "../chat/at.ts";
import type { ShotState } from "../state.ts";
import { At, Path } from "./at.ts";

export const overlay: ShotState[] = [
  {
    id: "block-handle-tooltip",
    screen: "Tooltip",
    state: "A page open beside the conversation, a block's handle hovered with its tooltip",
    path: `${Path.chat}?artifact=sidecar-sweep-findings`,
    steps: [
      { do: "wait", ms: 1_500 },
      { do: "click", at: At.pageBlock },
      { do: "hover", at: At.pageBlock },
      { do: "hover", at: 'button[aria-label="Drag to move, click to select"]' },
    ],
  },
  {
    id: "toast",
    screen: "Toast",
    state: "A toast after a copy",
    path: Path.chat,
    steps: [
      { do: "click", at: 'button[aria-label="Copy"]' },
      { do: "wait", ms: 300 },
    ],
  },
  {
    id: "slash-list-end",
    screen: "A list that scrolls",
    state: "The prompt's slash list scrolled to its end",
    path: Path.chat,
    steps: [
      { do: "click", at: ChatAt.box },
      { do: "type", text: "/" },
      { do: "scroll", at: '[data-region="composer-picks"]', to: "end" },
    ],
  },
  {
    id: "pick-hover",
    screen: "Pick",
    state: "Comment mode armed and a block of the conversation hovered, its chip",
    path: Path.chat,
    steps: [
      { do: "press", key: "Mod+Shift+K" },
      { do: "hover", at: '[data-region="conversation"] p', nth: 1 },
    ],
  },
  {
    id: "pick-piece",
    screen: "Pick",
    state: "Comment mode armed and a block picked, which lands in the composer as a piece",
    path: Path.chat,
    steps: [
      { do: "press", key: "Mod+Shift+K" },
      { do: "click", at: '[data-region="conversation"] p', nth: 1 },
    ],
  },
];
