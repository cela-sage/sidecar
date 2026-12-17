import type { ShotState } from "../state.ts";
import { At, Path, type StateOf } from "./at.ts";

const flow = ({ id, state, steps = [], widths }: StateOf): ShotState => ({
  id,
  widths,
  screen: "New project",
  state,
  path: Path.chat,
  steps: [
    { do: "click", at: At.projectChip },
    { do: "wait", ms: 600 },
    { do: "click", at: At.menuRow, text: "New project" },
    { do: "wait", ms: 1_200 },
    ...steps,
  ],
});

// The pointer leaves the tree after the menu, so a team's hover card does not open over the editor's head.
const rules = ({ id, state, steps = [], widths }: StateOf): ShotState => ({
  id,
  screen: "Rules",
  state,
  ...(widths ? { widths } : {}),
  path: Path.chat,
  steps: [
    { do: "click", at: At.domainHead, button: "right" },
    { do: "wait", ms: 600 },
    { do: "click", at: At.menuRow, text: "Rules" },
    { do: "wait", ms: 1_500 },
    { do: "hover", at: ".editor .text" },
    { do: "wait", ms: 600 },
    ...steps,
  ],
});

export const project: ShotState[] = [
  {
    id: "onboard-refused",
    screen: "Onboard",
    state: "Onboard again, whose reading the run refuses, so its failure shows under the reading",
    path: Path.chat,
    steps: [
      { do: "click", at: At.projectChip },
      { do: "wait", ms: 600 },
      { do: "click", at: At.menuRow, text: "Onboard again" },
      { do: "wait", ms: 2_000 },
      { do: "hover", at: "h1, h2", text: "Reading what it has" },
    ],
  },
  flow({ id: "new-project", state: "The New project flow, its first step" }),
  flow({
    id: "new-project-step-hover",
    state: "A later step hovered, which waits on the folders, where the window is wide enough for the steps",
    steps: [{ do: "hover", at: '[aria-label="Steps"] button', nth: 1 }],
    widths: [1512],
  }),
  flow({
    id: "new-project-choose-hover",
    state: "Choose folders hovered",
    steps: [{ do: "hover", at: '[aria-label="New project"] .ink-btn' }],
  }),
  flow({
    id: "new-project-close-hover",
    state: "Its close hovered, its tooltip",
    steps: [{ do: "hover", at: '[aria-label="New project"] button[aria-label^="Close"]' }],
  }),
  flow({
    id: "new-project-escape",
    state: "Esc closes it, the draft stays in the tree",
    steps: [{ do: "press", key: "Escape" }],
  }),
  rules({ id: "rules", state: "A domain's rules" }),
  rules({
    id: "rules-ask-refused",
    state: "A question asked of the seat, which the run refuses, so its failure shows under the composer",
    steps: [
      { do: "click", at: ".compose textarea" },
      { do: "type", text: "Which rule covers names?" },
      { do: "press", key: "Enter" },
      { do: "wait", ms: 1_500 },
    ],
  }),
  rules({
    id: "rules-save-refused",
    state: "A typed edit saved with Command S, which the run refuses, so the failure shows in the head's band",
    steps: [
      { do: "click", at: ".editor .text" },
      { do: "press", key: "End" },
      { do: "type", text: " Keep it short." },
      { do: "press", key: "Meta+s" },
      { do: "wait", ms: 1_500 },
    ],
  }),
  rules({
    id: "rules-layer",
    state: "A layer picked in the rules",
    steps: [
      { do: "click", at: ".layers .layer", nth: 2 },
      { do: "wait", ms: 1_000 },
    ],
    widths: [1512],
  }),
  rules({
    id: "rules-layers-folded",
    state: "The rules' layers opened from the head's button, where the window is narrow",
    steps: [
      { do: "click", at: 'button[aria-label="Layers"]' },
      { do: "wait", ms: 600 },
    ],
    widths: [1000],
  }),
];
