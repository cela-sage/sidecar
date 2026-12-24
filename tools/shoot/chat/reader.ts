import type { ShotState } from "../state.ts";
import type { Step } from "../step.ts";
import { At, Path } from "./at.ts";

const SCREEN = "Reader";

const nameRow = (text: string): Step[] => [
  { do: "click", at: At.name },
  { do: "click", at: At.menuRow, text },
];
const openLink = [...nameRow("Open a link or a file"), { do: "click", at: At.openUrl }] satisfies Step[];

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
    id: "reader-name-hover",
    screen: SCREEN,
    state: "The page's name hovered",
    path: Path.document,
    steps: [{ do: "hover", at: At.name }],
  },
  {
    id: "reader-menu",
    screen: SCREEN,
    state: "The menu under the name, with every page and place",
    path: Path.document,
    steps: [{ do: "click", at: At.name }],
  },
  {
    id: "reader-menu-switch",
    screen: SCREEN,
    state: "Another document picked in the menu, its own page shown",
    path: Path.document,
    steps: nameRow("Sidecar sweep: findings"),
  },
  {
    id: "reader-menu-key",
    screen: SCREEN,
    state: "The menu walked with the arrow key",
    path: Path.document,
    steps: [
      { do: "click", at: At.name },
      { do: "press", key: "ArrowDown" },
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
      { do: "hover", at: At.menuRow, nth: 1 },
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
    id: "reader-open-open-url",
    screen: SCREEN,
    state: "The menu, its open field focused with an address typed",
    path: Path.document,
    steps: [...openLink, { do: "type", text: "~/notes.md" }],
  },
  {
    id: "reader-open-search",
    screen: SCREEN,
    state: "The menu, its open field holding a search",
    path: Path.document,
    steps: [...openLink, { do: "type", text: "ink design system" }],
  },
  {
    id: "reader-open-address",
    screen: SCREEN,
    state: "The menu, its open field holding a site's address",
    path: Path.document,
    steps: [...openLink, { do: "type", text: "github.com" }],
  },
  {
    id: "reader-fullscreen",
    screen: SCREEN,
    state: "A document in fullscreen",
    path: Path.document,
    steps: [{ do: "click", at: At.fullscreen }],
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
      { do: "click", at: At.fullscreen },
    ],
  },
  {
    id: "reader-fullscreen-shrink-hover",
    screen: SCREEN,
    state: "Fullscreen, its exit button hovered",
    path: Path.document,
    steps: [
      { do: "click", at: At.fullscreen },
      { do: "hover", at: At.shrink },
    ],
  },
];
