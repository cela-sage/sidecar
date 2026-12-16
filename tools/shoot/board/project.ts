import type { ShotState } from "../state.ts";
import { At, Path } from "./at.ts";

const flow = (id: string, state: string, steps: ShotState["steps"] = []): ShotState => ({
  id,
  screen: "New project",
  state,
  path: Path.chat,
  steps: [{ do: "click", at: At.newProject }, { do: "wait", ms: 1_200 }, ...steps],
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

const step = (name: string): ShotState["steps"] => [
  { do: "click", at: '[aria-label="New project"] button', text: name },
  { do: "wait", ms: 1_000 },
];

export const project: ShotState[] = [
  flow("new-project", "The New project flow, its first step"),
  flow("new-project-face", "Its Face step", step("Face")),
  flow("new-project-domains", "Its Domains step", step("Domains")),
  flow("new-project-rules", "Its Rules step", step("Rules")),
  flow("new-project-create", "Its Create step", step("Create")),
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
