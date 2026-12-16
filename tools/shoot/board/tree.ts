import type { ShotState } from "../state.ts";
import { At, Path } from "./at.ts";

const tree = (id: string, state: string, steps: ShotState["steps"] = []): ShotState => ({
  id,
  screen: "Tree",
  state,
  path: Path.chat,
  steps,
});

export const orgTree: ShotState[] = [
  tree("tree", "Every domain and team of the project"),
  tree("tree-domain-hover", "A domain row hovered", [{ do: "hover", at: At.domainHead }]),
  tree("tree-team-hover", "A team row hovered, its counts and marks", [{ do: "hover", at: At.teamHead }]),
  tree("tree-team-qa-hover", "A QA team row hovered", [{ do: "hover", at: At.teamHead, text: "QA" }]),
  tree("tree-name-focus", "A team's name focused from the keyboard", [{ do: "focus", at: At.treeName, nth: 2 }]),
  tree("tree-emoji-hover", "A domain's emoji hovered, its tooltip", [{ do: "hover", at: At.domainEmoji }]),
  tree("tree-emoji-picker", "A domain's emoji picker open", [
    { do: "click", at: At.domainEmoji },
    { do: "wait", ms: 800 },
  ]),
  tree("tree-emoji-picker-search", "The emoji picker with a search typed", [
    { do: "click", at: At.domainEmoji },
    { do: "wait", ms: 800 },
    { do: "type", text: "rock" },
  ]),
  tree("tree-fold-hover", "A domain's fold chevron hovered", [{ do: "hover", at: At.fold }]),
  tree("tree-folded", "A domain folded", [
    { do: "click", at: At.fold },
    { do: "wait", ms: 600 },
  ]),
  tree("tree-raised-hover", "A raised mark hovered, its tooltip", [{ do: "hover", at: At.raised }]),
  tree("tree-raised-bell", "A raised mark pressed, the bell on it", [
    { do: "click", at: At.raised },
    { do: "wait", ms: 800 },
  ]),
  tree("tree-domain-menu", "A domain's context menu", [
    { do: "click", at: At.domainHead, button: "right" },
    { do: "wait", ms: 600 },
  ]),
  tree("tree-domain-menu-hover", "A domain's context menu, a row hovered", [
    { do: "click", at: At.domainHead, button: "right" },
    { do: "wait", ms: 600 },
    { do: "hover", at: At.menuRow, nth: 1 },
  ]),
  tree("tree-team-menu", "A team's context menu", [
    { do: "click", at: At.teamHead, button: "right" },
    { do: "wait", ms: 600 },
  ]),
  tree("tree-team-rename", "A team being renamed in place", [
    { do: "click", at: At.teamHead, button: "right" },
    { do: "wait", ms: 600 },
    { do: "click", at: At.menuRow, text: "Rename" },
    { do: "wait", ms: 600 },
  ]),
  tree("tree-team-describe", "A team being described in place", [
    { do: "click", at: At.teamHead, button: "right" },
    { do: "wait", ms: 600 },
    { do: "click", at: At.menuRow, text: "Describe" },
    { do: "wait", ms: 600 },
  ]),
  tree("tree-room-menu", "Your room's context menu", [
    { do: "click", at: `${At.tree} .head`, button: "right" },
    { do: "wait", ms: 600 },
  ]),
  tree("tree-agent-hover", "A seated agent's row hovered", [{ do: "hover", at: `${At.tree} .row[data-conversation="5eed0001"]` }]),
  tree("tree-agent-needs-hover", "An agent that needs you, hovered", [{ do: "hover", at: `${At.tree} .row[data-conversation="5eed0002"]` }]),
  tree("tree-agent-face-hover", "An agent's face hovered, its card", [{ do: "hover", at: `${At.tree} .row[data-conversation="5eed0001"] .lead` }]),
  tree("tree-agent-menu", "A seated agent's context menu", [
    { do: "click", at: `${At.tree} .row[data-conversation="5eed0001"]`, button: "right" },
    { do: "wait", ms: 600 },
  ]),
  tree("tree-sleepers-hover", "The offline and removed agents tucked beside their team, hovered", [
    { do: "hover", at: `${At.tree} .sleepers` },
  ]),
  tree("tree-sleepers-open", "The tucked agents unfolded", [
    { do: "click", at: `${At.tree} .sleepers` },
    { do: "wait", ms: 600 },
  ]),
];
