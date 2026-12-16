import type { ShotState } from "../state.ts";
import { At, Path } from "./at.ts";

const dock = (id: string, state: string, steps: ShotState["steps"] = []): ShotState => ({
  id,
  screen: "Terminal dock",
  state,
  path: Path.chat,
  steps: [{ do: "click", at: At.terminal }, { do: "wait", ms: 2_000 }, ...steps],
});

export const terminal: ShotState[] = [
  dock("dock", "The terminal dock open"),
  dock("dock-tab-hover", "A dock tab hovered", [{ do: "hover", at: '[data-region="dock"] [role="tab"]' }]),
  dock("dock-new-hover", "New shell hovered, its tooltip", [
    { do: "hover", at: '[data-region="dock"] button[aria-label="New terminal"]' },
  ]),
  dock("dock-resizer-hover", "The dock's resize handle hovered", [
    { do: "hover", at: '[aria-label="Resize the tool window"]' },
  ]),
  dock("dock-closed-key", "⌥F12 closes it again", [{ do: "press", key: "Alt+F12" }]),
];
