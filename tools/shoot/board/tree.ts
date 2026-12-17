import { SeedWrite, type ShotState } from "../state.ts";
import { At, Path, type StateOf } from "./at.ts";

const tree = ({ id, state, steps = [] }: StateOf): ShotState => ({
  id,
  screen: "Tree",
  state,
  path: Path.chat,
  steps,
});

// Each project whose domains or mark draw from a stored emoji, picked in the title bar by its place in the seed's order, since the before writes an emoji before some names.
const projectTree = ({ key, name, nth }: { key: string; name: string; nth: number }): ShotState =>
  tree({
    id: `tree-project-${key}`,
    state: `${name}'s tree, its domains' icons and its mark`,
    steps: [
      { do: "click", at: At.projectChip },
      { do: "click", at: '[aria-label="Projects"] [role="menuitemradio"]', nth },
      { do: "wait", ms: 800 },
    ],
  });

export const orgTree: ShotState[] = [
  projectTree({ key: "madong", name: "madong", nth: 3 }),
  projectTree({ key: "moneyfarm", name: "Moneyfarm", nth: 0 }),
  projectTree({ key: "nana", name: "Nana", nth: 2 }),
  projectTree({ key: "meta", name: "meta", nth: 4 }),
  tree({ id: "tree", state: "Every domain and team of the project" }),
  tree({ id: "tree-domain-hover", state: "A domain row hovered", steps: [{ do: "hover", at: At.domainHead }] }),
  tree({
    id: "tree-team-hover",
    state: "A team row hovered, its counts and marks",
    steps: [{ do: "hover", at: At.teamHead }],
  }),
  tree({
    id: "tree-team-qa-hover",
    state: "A QA team row hovered",
    steps: [{ do: "hover", at: At.teamHead, text: "QA" }],
  }),
  tree({
    id: "tree-name-focus",
    state: "A team's name focused from the keyboard",
    steps: [{ do: "focus", at: At.treeName, nth: 2 }],
  }),
  tree({
    id: "tree-emoji-picker",
    state: "A domain's icon pick, by the third row of its menu",
    steps: [
      { do: "click", at: At.domainHead, button: "right" },
      { do: "wait", ms: 600 },
      { do: "click", at: At.menuRow, nth: 2 },
      { do: "wait", ms: 800 },
    ],
  }),
  tree({
    id: "tree-emoji-picker-search",
    state: "The icon pick with a filter typed",
    steps: [
      { do: "click", at: At.domainHead, button: "right" },
      { do: "wait", ms: 600 },
      { do: "click", at: At.menuRow, nth: 2 },
      { do: "wait", ms: 800 },
      { do: "type", text: "code" },
    ],
  }),
  tree({ id: "tree-fold-hover", state: "A domain's fold chevron hovered", steps: [{ do: "hover", at: At.fold }] }),
  tree({
    id: "tree-folded",
    state: "A domain folded",
    steps: [
      { do: "click", at: At.fold },
      { do: "wait", ms: 600 },
    ],
  }),
  tree({
    id: "tree-raised-hover",
    state: "A raised mark hovered, its tooltip",
    steps: [{ do: "hover", at: At.raised }],
  }),
  tree({
    id: "tree-raised-bell",
    state: "A raised mark pressed, the bell on it",
    steps: [
      { do: "click", at: At.raised },
      { do: "wait", ms: 800 },
    ],
  }),
  tree({
    id: "tree-domain-menu",
    state: "A domain's context menu",
    steps: [
      { do: "click", at: At.domainHead, button: "right" },
      { do: "wait", ms: 600 },
    ],
  }),
  tree({
    id: "tree-domain-menu-hover",
    state: "A domain's context menu, a row hovered",
    steps: [
      { do: "click", at: At.domainHead, button: "right" },
      { do: "wait", ms: 600 },
      { do: "hover", at: At.menuRow, nth: 1 },
    ],
  }),
  tree({
    id: "tree-team-menu",
    state: "A team's context menu",
    steps: [
      { do: "click", at: At.teamHead, button: "right" },
      { do: "wait", ms: 600 },
    ],
  }),
  tree({
    id: "tree-team-rename",
    state: "A team being renamed in place",
    steps: [
      { do: "click", at: At.teamHead, button: "right" },
      { do: "wait", ms: 600 },
      { do: "click", at: At.menuRow, text: "Rename" },
      { do: "wait", ms: 600 },
    ],
  }),
  tree({
    id: "tree-team-describe",
    state: "A team being described in place",
    steps: [
      { do: "click", at: At.teamHead, button: "right" },
      { do: "wait", ms: 600 },
      { do: "click", at: At.menuRow, text: "Describe" },
      { do: "wait", ms: 600 },
    ],
  }),
  tree({
    id: "tree-room-menu",
    state: "Your room's context menu",
    steps: [
      { do: "click", at: `${At.tree} .head`, button: "right" },
      { do: "wait", ms: 600 },
    ],
  }),
  tree({
    id: "tree-agent-hover",
    state: "A seated agent's row hovered",
    steps: [{ do: "hover", at: `${At.tree} .row[data-conversation="5eed0001"]` }],
  }),
  tree({
    id: "tree-agent-needs-hover",
    state: "An agent that needs you, hovered",
    steps: [{ do: "hover", at: `${At.tree} .row[data-conversation="5eed0002"]` }],
  }),
  tree({
    id: "tree-agent-face-hover",
    state: "An agent's face hovered, its card",
    steps: [{ do: "hover", at: `${At.tree} .row[data-conversation="5eed0001"] .lead` }],
  }),
  tree({
    id: "tree-agent-menu",
    state: "A seated agent's context menu",
    steps: [
      { do: "click", at: `${At.tree} .row[data-conversation="5eed0001"]`, button: "right" },
      { do: "wait", ms: 600 },
    ],
  }),
  tree({
    id: "tree-sleepers-hover",
    state: "The offline and removed agents tucked beside their team, hovered",
    steps: [{ do: "hover", at: `${At.tree} .sleepers` }],
  }),
  tree({
    id: "tree-sleepers-open",
    state: "The tucked agents unfolded",
    steps: [
      { do: "click", at: `${At.tree} .sleepers` },
      { do: "wait", ms: 600 },
    ],
  }),
  tree({
    id: "tree-team-rules",
    state: "A team's menu, then Rules",
    steps: [
      { do: "click", at: At.teamHead, button: "right" },
      { do: "wait", ms: 600 },
      { do: "click", at: '[role^="menuitem"]', text: "Rules" },
      { do: "wait", ms: 1_200 },
    ],
  }),
  tree({
    id: "tree-domain-rules",
    state: "A domain's menu, then Rules",
    steps: [
      { do: "click", at: At.domainHead, button: "right" },
      { do: "wait", ms: 600 },
      { do: "click", at: '[role^="menuitem"]', text: "Rules" },
      { do: "wait", ms: 1_200 },
    ],
  }),
  tree({
    id: "tree-domain-rename",
    state: "A domain's menu, then Rename, the field in place",
    steps: [
      { do: "click", at: At.domainHead, button: "right" },
      { do: "wait", ms: 600 },
      { do: "click", at: '[role^="menuitem"]', text: "Rename" },
      { do: "wait", ms: 400 },
    ],
  }),
  {
    id: "tree-team-board",
    screen: "Tree",
    seed: "write",
    state: "A team's hover card, then Domain board, which opens its Domain Lead's conversation on the board",
    path: `/c/${SeedWrite.chief}`,
    steps: [
      { do: "click", at: `${At.domainHead} .chevron` },
      { do: "wait", ms: 800 },
      { do: "hover", at: At.teamHead, text: "Notes" },
      { do: "wait", ms: 900 },
      { do: "click", at: ".ink-btn", text: "Domain board" },
      { do: "wait", ms: 2_000 },
    ],
  },
  {
    id: "turn-team-board",
    screen: "Conversation",
    seed: "write",
    state: "A team's board in its member's conversation, then Domain board",
    path: `/c/${SeedWrite.reviewer}`,
    steps: [
      { do: "click", at: ".ink-btn", text: "Domain board" },
      { do: "wait", ms: 2_000 },
    ],
  },
  tree({
    id: "tree-agent-open",
    state: "An agent's card, then Open conversation",
    steps: [
      { do: "hover", at: `${At.tree} .row[data-conversation="5eed0001"] .lead` },
      { do: "wait", ms: 900 },
      { do: "click", at: ".ink-btn", text: "Open conversation" },
      { do: "wait", ms: 1_500 },
    ],
  }),
];
