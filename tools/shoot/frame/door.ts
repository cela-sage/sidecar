import type { ShotState } from "../state.ts";
import { At, Path } from "./at.ts";

export const door: ShotState[] = [
  {
    id: "door-open",
    screen: "Door",
    state: "Chief of Staff's panel open",
    path: Path.chat,
    steps: [{ do: "click", at: At.chief }],
  },
  {
    id: "door-plus-menu",
    screen: "Door",
    state: "Chief of Staff's panel, its composer's add control pressed",
    path: Path.chat,
    steps: [
      { do: "click", at: At.chief },
      { do: "wait", ms: 600 },
      { do: "click", at: '.ink-composer button[aria-label="Attach a file"]' },
      { do: "wait", ms: 600 },
    ],
  },
  {
    id: "door-pick",
    screen: "Door",
    state: "Chief of Staff's panel, who to ask open",
    path: Path.chat,
    steps: [
      { do: "click", at: At.chief },
      { do: "click", at: '[data-region="door-pick"]' },
    ],
  },
  {
    id: "door-full-hover",
    screen: "Door",
    state: "Chief of Staff's panel, its head buttons hovered",
    path: Path.chat,
    steps: [
      { do: "click", at: At.chief },
      { do: "hover", at: '[data-region="ask-door"] button[aria-label="Close"]' },
    ],
  },
  {
    id: "quick-prompt",
    screen: "Quick prompt",
    state: "Quick prompt open with its key",
    path: Path.chat,
    steps: [{ do: "press", key: "Mod+K" }],
  },
  {
    id: "quick-prompt-typed",
    screen: "Quick prompt",
    state: "Quick prompt with a line typed",
    path: Path.chat,
    steps: [
      { do: "press", key: "Mod+K" },
      { do: "type", text: "Where does the sweep stand?" },
    ],
  },
  {
    id: "quick-prompt-mention",
    screen: "Quick prompt",
    state: "Quick prompt with an @ typed, its list open",
    path: Path.chat,
    steps: [
      { do: "press", key: "Mod+K" },
      { do: "type", text: "@" },
      { do: "wait", ms: 500 },
    ],
  },
];
