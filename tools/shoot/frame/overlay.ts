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
    id: "artifact-tab-hover",
    screen: "Tooltip",
    state: "A page open beside the conversation, its cut tab hovered",
    path: `${Path.chat}?artifact=sidecar-sweep-findings`,
    steps: [
      { do: "wait", ms: 1_500 },
      { do: "hover", at: '[data-region="conversation-stage"] [role="tab"]', nth: 1 },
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
];
