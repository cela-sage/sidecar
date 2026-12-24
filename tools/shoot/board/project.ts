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
    { do: "hover", at: `${At.rules} .title` },
    { do: "wait", ms: 600 },
    ...steps,
  ],
});

export const project: ShotState[] = [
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
    id: "rules-save-refused",
    state: "A line typed, which the run refuses to save, so the failure shows under the card",
    steps: [
      { do: "click", at: `${At.rules} textarea` },
      { do: "press", key: "End" },
      { do: "type", text: " Keep it short." },
      { do: "wait", ms: 1_500 },
    ],
  }),
  rules({
    id: "rules-project",
    state: "The project's rules, from the tab above the domain's",
    steps: [
      { do: "click", at: `${At.rules} [role="tab"]` },
      { do: "wait", ms: 1_000 },
    ],
  }),
];
