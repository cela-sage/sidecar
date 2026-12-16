import type { ShotState } from "../state.ts";
import type { Step } from "../step.ts";
import { At, Path } from "./at.ts";

const SCREEN = "Composer";
const LONG =
  "there are a lot of inconsistency in the app. Map out all unused feature on sidecar and remove them. " +
  "Do a complete sweep of all the elements and use Ink design system. Be exhaustive from UI and UX side, " +
  "I want you to be very nitty on experience";

const typed = (text: string): Step[] => [
  { do: "click", at: At.box },
  { do: "type", text },
];

export const composer: ShotState[] = [
  {
    id: "composer-focus",
    screen: SCREEN,
    state: "Empty and focused from the keyboard",
    path: Path.chat,
    steps: [{ do: "focus", at: At.box }],
  },
  {
    id: "composer-line",
    screen: SCREEN,
    state: "One line typed",
    path: Path.chat,
    steps: typed("Can you look at the board?"),
  },
  {
    id: "composer-long",
    screen: SCREEN,
    state: "Four lines typed: plus, last line and send on one bottom line",
    path: Path.chat,
    steps: typed(LONG),
  },
  {
    id: "composer-bang",
    screen: SCREEN,
    state: "A bang command typed over two lines, the hint on the bottom line",
    path: Path.chat,
    steps: typed(`!ls -la ${LONG.slice(0, 120)}`),
  },
  {
    id: "composer-slash",
    screen: SCREEN,
    state: "A slash typed, the full command list",
    path: Path.chat,
    steps: typed("/"),
  },
  {
    id: "composer-slash-filtered",
    screen: SCREEN,
    state: "A slash and two letters typed, the filtered command list",
    path: Path.chat,
    steps: typed("/co"),
  },
  {
    id: "composer-slash-key",
    screen: SCREEN,
    state: "The command list walked with the arrow key",
    path: Path.chat,
    steps: [...typed("/"), { do: "press", key: "ArrowDown" }, { do: "press", key: "ArrowDown" }],
  },
  {
    id: "composer-mention",
    screen: SCREEN,
    state: "An at sign typed, the mention list",
    path: Path.chat,
    steps: typed("@"),
  },
  {
    id: "composer-mention-filtered",
    screen: SCREEN,
    state: "An at sign and two letters typed, the filtered mention list",
    path: Path.chat,
    steps: typed("@Ju"),
  },
  {
    id: "composer-mention-none",
    screen: SCREEN,
    state: "An at sign and letters no agent has, the no-match line",
    path: Path.chat,
    steps: typed("@Zq"),
  },
  {
    id: "composer-plus-hover",
    screen: SCREEN,
    state: "The plus hovered, its tooltip",
    path: Path.chat,
    steps: [{ do: "hover", at: At.plus }],
  },
  {
    id: "composer-plus-menu",
    screen: SCREEN,
    state: "The plus menu open",
    path: Path.chat,
    steps: [{ do: "click", at: At.plus }],
  },
  {
    id: "composer-plus-row-hover",
    screen: SCREEN,
    state: "The plus menu open, Model hovered",
    path: Path.chat,
    steps: [
      { do: "click", at: At.plus },
      { do: "hover", at: At.menuRow, text: "Model" },
    ],
  },
  {
    id: "composer-model",
    screen: SCREEN,
    state: "The model picker, opened from the plus menu",
    path: Path.chat,
    steps: [
      { do: "click", at: At.plus },
      { do: "click", at: At.menuRow, text: "Model" },
    ],
  },
  {
    id: "composer-mode",
    screen: SCREEN,
    state: "The mode picker, opened from the plus menu",
    path: Path.chat,
    steps: [
      { do: "click", at: At.plus },
      { do: "click", at: At.menuRow, text: "Mode" },
    ],
  },
  {
    id: "composer-send-empty-hover",
    screen: SCREEN,
    state: "Send hovered while it is disabled",
    path: Path.chat,
    steps: [{ do: "hover", at: At.send }],
  },
  {
    id: "composer-send-hover",
    screen: SCREEN,
    state: "Send hovered with text typed",
    path: Path.chat,
    steps: [...typed("Can you look at the board?"), { do: "hover", at: At.send }],
  },
  {
    id: "composer-edits",
    screen: SCREEN,
    state: "The composer of the conversation with edits",
    path: Path.edits,
    steps: typed(LONG),
  },
  {
    id: "composer-model-online",
    screen: SCREEN,
    state: "An online conversation, the model list opened from the plus menu",
    path: Path.online,
    steps: [
      { do: "click", at: At.plus },
      { do: "click", at: At.menuRow, text: "Model" },
    ],
  },
  {
    id: "composer-model-confirm",
    screen: SCREEN,
    state: "An online conversation with history, another model picked, and its confirm before the switch",
    path: Path.online,
    steps: [
      { do: "click", at: At.plus },
      { do: "click", at: At.menuRow, text: "Model" },
      { do: "click", at: At.menuRow, text: "Haiku" },
    ],
  },
  {
    id: "composer-mode-online",
    screen: SCREEN,
    state: "An online conversation, the mode list opened from the plus menu",
    path: Path.online,
    steps: [
      { do: "click", at: At.plus },
      { do: "click", at: '[role="menu"][aria-label="Attach, model and mode"] [role="menuitem"]', nth: 2 },
    ],
  },
  {
    id: "composer-context-warning",
    screen: SCREEN,
    state: "Context past its line, the composer's warning pressed and the context panel beside it",
    path: Path.online,
    steps: [{ do: "click", at: "button.ink-composer__hint" }],
  },
  {
    id: "rules-place",
    screen: SCREEN,
    state: "The rules panel from the plus menu's Mode, its save place opened",
    path: Path.online,
    steps: [
      { do: "click", at: At.plus },
      { do: "click", at: '[role="menu"][aria-label="Attach, model and mode"] [role="menuitem"]', nth: 2 },
      { do: "click", at: '[aria-label="Permission mode"] [role="menuitem"]', nth: 2 },
      { do: "wait", ms: 800 },
      { do: "click", at: '[aria-label="Rules"] button[aria-haspopup="menu"]' },
    ],
  },
  {
    id: "resume-sheet",
    screen: SCREEN,
    state: "The Resume sheet from /resume, each row with its age",
    path: Path.online,
    steps: [...typed("/resume"), { do: "press", key: "Enter" }, { do: "wait", ms: 2500 }],
  },
  {
    id: "blocked-list",
    screen: SCREEN,
    state: "Recently blocked from the plus menu's Mode",
    path: Path.online,
    steps: [
      { do: "click", at: At.plus },
      { do: "click", at: '[role="menu"][aria-label="Attach, model and mode"] [role="menuitem"]', nth: 2 },
      { do: "click", at: '[aria-label="Permission mode"] [role="menuitem"]', nth: 1 },
      { do: "wait", ms: 800 },
    ],
  },
];
