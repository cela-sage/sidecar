import type { ShotState } from "../state.ts";
import type { Step } from "../step.ts";
import { At, Path } from "./at.ts";

const SCREEN = "Reader";

const sheetRow = (text: string): Step[] => [
  { do: "click", at: At.sheetMenu },
  { do: "click", at: At.menuRow, text },
];

export const reader: ShotState[] = [
  { id: "reader-document", screen: SCREEN, state: "A document open in the reader", path: Path.document },
  {
    id: "reader-page",
    screen: SCREEN,
    state: "An HTML page open in the reader, its whole framed page out of the compare since its agents' eyes move",
    path: Path.page,
    moving: At.frame,
  },
  {
    id: "reader-edited",
    screen: SCREEN,
    state: "A page a turn has written, with its versions",
    path: `${Path.edits}?face=artifacts`,
  },
  {
    id: "reader-tab-hover",
    screen: SCREEN,
    state: "A tab that is not open, hovered",
    path: Path.document,
    steps: [{ do: "hover", at: `${At.tab}[aria-selected="false"]`, nth: 1 }],
  },
  {
    id: "reader-tab-cut-hover",
    screen: SCREEN,
    state: "The open tab, its title cut, hovered, its whole title in a Tooltip",
    path: Path.document,
    steps: [{ do: "hover", at: `${At.tab}[aria-selected="true"]` }],
  },
  {
    id: "reader-tab-switch",
    screen: SCREEN,
    state: "Another document's tab pressed, its own page shown",
    path: Path.document,
    steps: [{ do: "click", at: At.tab, text: "Sidecar sweep: findings" }],
  },
  {
    id: "reader-tab-key",
    screen: SCREEN,
    state: "The tabs walked with the arrow key",
    path: Path.document,
    steps: [
      { do: "focus", at: At.tab, nth: 0 },
      { do: "press", key: "ArrowRight" },
    ],
  },
  {
    id: "reader-scrolled",
    screen: SCREEN,
    state: "A document scrolled down",
    path: Path.document,
    steps: [{ do: "scroll", at: '[data-region="artifact-sheet"] .read', to: 1_200 }],
  },
  {
    id: "reader-sheet-menu",
    screen: SCREEN,
    state: "The sheet's menu open",
    path: Path.document,
    steps: [{ do: "click", at: At.sheetMenu }],
  },
  {
    id: "reader-sheet-menu-hover",
    screen: SCREEN,
    state: "The sheet's menu open, a row hovered",
    path: Path.document,
    steps: [
      { do: "click", at: At.sheetMenu },
      { do: "hover", at: At.menuRow, text: "Fullscreen" },
    ],
  },
  {
    id: "reader-close-hover",
    screen: SCREEN,
    state: "The sheet's close button hovered, its tooltip",
    path: Path.document,
    steps: [{ do: "hover", at: At.closeSheet }],
  },
  {
    id: "reader-list",
    screen: SCREEN,
    state: "The Artifacts list shown over the sheet",
    path: Path.document,
    steps: sheetRow("Show Artifacts"),
  },
  {
    id: "reader-list-row-hover",
    screen: SCREEN,
    state: "The Artifacts list, a row hovered with its remove button",
    path: Path.document,
    steps: [...sheetRow("Show Artifacts"), { do: "hover", at: At.listRow, nth: 1 }],
  },
  {
    id: "reader-list-open-url",
    screen: SCREEN,
    state: "The Artifacts list, its open field focused with an address typed",
    path: Path.document,
    steps: [...sheetRow("Show Artifacts"), { do: "click", at: At.openUrl }, { do: "type", text: "~/notes.md" }],
  },
  {
    id: "reader-list-search",
    screen: SCREEN,
    state: "The Artifacts list, its open field holding a search",
    path: Path.document,
    steps: [...sheetRow("Show Artifacts"), { do: "click", at: At.openUrl }, { do: "type", text: "ink design system" }],
  },
  {
    id: "reader-list-address",
    screen: SCREEN,
    state: "The Artifacts list, its open field holding a site's address",
    path: Path.document,
    steps: [...sheetRow("Show Artifacts"), { do: "click", at: At.openUrl }, { do: "type", text: "github.com" }],
  },
  {
    id: "reader-fullscreen",
    screen: SCREEN,
    state: "A document in fullscreen",
    path: Path.document,
    steps: sheetRow("Fullscreen"),
  },
  {
    id: "reader-fullscreen-island",
    screen: SCREEN,
    state: "A document in fullscreen with a message typed, the floating composer",
    path: Path.chat,
    steps: [
      { do: "click", at: At.box },
      { do: "type", text: "Can you tighten the second section?" },
      { do: "click", at: At.beside },
      ...sheetRow("Fullscreen"),
    ],
  },
  {
    id: "reader-fullscreen-shrink-hover",
    screen: SCREEN,
    state: "Fullscreen, its exit button hovered",
    path: Path.document,
    steps: [...sheetRow("Fullscreen"), { do: "hover", at: At.shrink }],
  },
];
