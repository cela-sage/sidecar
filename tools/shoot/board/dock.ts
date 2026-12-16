import type { ShotState } from "../state.ts";
import { At, Path, type StateOf } from "./at.ts";

const dock = ({ id, state, steps = [] }: StateOf): ShotState => ({
  id,
  screen: "Terminal dock",
  state,
  path: Path.chat,
  steps: [{ do: "click", at: At.terminal }, { do: "wait", ms: 2_000 }, ...steps],
});

export const terminal: ShotState[] = [
  dock({ id: "dock", state: "The terminal dock open" }),
  dock({
    id: "dock-tab-hover",
    state: "A dock tab hovered",
    steps: [{ do: "hover", at: '[data-region="dock"] [role="tab"]' }],
  }),
  dock({
    id: "dock-new-hover",
    state: "New shell hovered, its tooltip",
    steps: [{ do: "hover", at: '[data-region="dock"] button[aria-label="New terminal"]' }],
  }),
  dock({
    id: "dock-resizer-hover",
    state: "The dock's resize handle hovered",
    steps: [{ do: "hover", at: '[aria-label="Resize the tool window"]' }],
  }),
  dock({ id: "dock-closed-key", state: "⌥F12 closes it again", steps: [{ do: "press", key: "Alt+F12" }] }),
];
