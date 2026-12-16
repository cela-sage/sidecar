import type { ShotState } from "../state.ts";
import { At, Path } from "./at.ts";

const flow = (id: string, state: string, steps: ShotState["steps"] = []): ShotState => ({
  id,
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

const rules = (id: string, state: string, steps: ShotState["steps"] = []): ShotState => ({
  id,
  screen: "Rules",
  state,
  path: Path.chat,
  steps: [
    { do: "click", at: At.domainHead, button: "right" },
    { do: "wait", ms: 600 },
    { do: "click", at: At.menuRow, text: "Rules" },
    { do: "wait", ms: 1_500 },
    ...steps,
  ],
});

export const project: ShotState[] = [
  flow("new-project", "The New project flow, its first step"),
  flow("new-project-step-hover", "A later step hovered, which waits on the folders", [
    { do: "hover", at: '[aria-label="Steps"] button', nth: 1 },
  ]),
  flow("new-project-choose-hover", "Choose folders hovered", [{ do: "hover", at: '[aria-label="New project"] .ink-btn' }]),
  flow("new-project-close-hover", "Its close hovered, its tooltip", [
    { do: "hover", at: '[aria-label="New project"] button[aria-label^="Close"]' },
  ]),
  flow("new-project-escape", "Esc closes it, the draft stays in the tree", [{ do: "press", key: "Escape" }]),
  rules("rules", "A domain's rules"),
  rules("rules-layer", "A layer picked in the rules", [
    { do: "click", at: ".body button", nth: 1 },
    { do: "wait", ms: 1_000 },
  ]),
];
