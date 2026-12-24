import type { Let } from "./page.ts";
import type { ShotState } from "./state.ts";
import type { Step } from "./step.ts";

export interface Write extends Let {
  act: string;
}

// The whole of what the write set lets through, so any other write is refused and named, as in the main run.
export const WRITES: Write[] = [
  { act: "File it", method: "POST", path: /^\/api\/tasks$/ },
  { act: "A ticket's setting, such as its Priority", method: "PUT", path: /^\/api\/tasks\/[^/]+\/ticket$/ },
  { act: "A description block's colour", method: "PUT", path: /^\/api\/artifacts\/[^/]+\/source$/ },
  { act: "A team's Archive or Restore", method: "PATCH", path: /^\/api\/tasks\/[^/]+$/ },
  { act: "A reaction", method: "POST", path: /^\/api\/tasks\/[^/]+\/react$/ },
  { act: "Approve or Reject", method: "POST", path: /^\/api\/sessions\/[^/]+\/review$/ },
  { act: "The icon pick's Enter", method: "PUT", path: /^\/api\/domains\/[^/]+\/icon$/ },
  { act: "Roll back", method: "POST", path: /^\/api\/sessions\/[^/]+\/git\/rollback$/ },
  { act: "Push", method: "POST", path: /^\/api\/sessions\/[^/]+\/git\/land$/ },
  { act: "Add a folder", method: "PUT", path: /^\/api\/projects\/[^/]+$/ },
  { act: "Attach a file", method: "POST", path: /^\/api\/uploads$/ },
];

export interface Act extends ShotState {
  act: Write["act"];
}

// The run writes this picture into its own folder before it presses, so a choose step names it by this file alone.
export const PICTURE = "picture.png";
const CHIEF = "/c/5eed0101";
const REN = "/c/5eed0103";

const openProduct: Step[] = [
  { do: "wait", ms: 1_500 },
  { do: "click", at: '[data-region="workspace-tree"] .head.domain .name' },
  { do: "wait", ms: 800 },
];

const openBoard: Step[] = [
  { do: "click", at: '[data-region="board-place"] .open' },
  { do: "wait", ms: 1_500 },
];

const openGit: Step[] = [
  { do: "wait", ms: 2_500 },
  { do: "click", at: 'button[aria-label="Show the to review list"]' },
  { do: "wait", ms: 600 },
  { do: "click", at: '[role="tab"]', text: "Git" },
  { do: "wait", ms: 1_500 },
];

const act = (state: Act): Act => ({ storage: { "sc:project": "fieldbook" }, ...state });

export const ACTS: Act[] = [
  act({
    act: "File it",
    id: "file-it",
    screen: "New ticket",
    state: "A title typed in the new card, then ↵",
    path: CHIEF,
    steps: [
      ...openBoard,
      { do: "click", at: '[data-region="board"] button[aria-label="New ticket"]' },
      { do: "wait", ms: 600 },
      { do: "type", text: "Export notes as text" },
      { do: "press", key: "Enter" },
      { do: "wait", ms: 1_500 },
    ],
  }),
  act({
    act: "A ticket's setting, such as its Priority",
    id: "ticket-priority",
    screen: "Ticket",
    state: "Pin a note's menu, Priority, then high",
    path: CHIEF,
    steps: [
      ...openBoard,
      { do: "click", at: '[data-region="board"] .card', text: "FB-2" },
      { do: "wait", ms: 1_500 },
      { do: "click", at: '[data-region="ticket"] button[aria-label="More"]' },
      { do: "wait", ms: 600 },
      { do: "click", at: '[role^="menuitem"]', text: "Priority" },
      { do: "wait", ms: 400 },
      { do: "click", at: '[role^="menuitem"]', text: "high" },
      { do: "wait", ms: 1_000 },
    ],
  }),
  act({
    act: "A team's Archive or Restore",
    id: "team-restore",
    screen: "Tree",
    state: "Drafts' menu, then Restore",
    path: CHIEF,
    steps: [
      ...openProduct,
      { do: "click", at: '[data-region="workspace-tree"] .name', text: "Drafts", button: "right" },
      { do: "wait", ms: 600 },
      { do: "click", at: '[role^="menuitem"]', text: "Restore" },
      { do: "wait", ms: 1_500 },
    ],
  }),
  act({
    act: "The icon pick's Enter",
    id: "domain-icon",
    screen: "Tree",
    state: "Product's menu, Change icon, the next icon, then Enter",
    path: CHIEF,
    steps: [
      ...openProduct,
      { do: "click", at: '[data-region="workspace-tree"] .head.domain', button: "right" },
      { do: "wait", ms: 600 },
      { do: "click", at: '[role^="menuitem"]', text: "Change icon" },
      { do: "wait", ms: 600 },
      { do: "press", key: "ArrowRight" },
      { do: "press", key: "Enter" },
      { do: "wait", ms: 1_500 },
    ],
  }),
  act({
    act: "A reaction",
    id: "raise-yes",
    screen: "Channel",
    state: "Pia's raise, opened from Chief of Staff's chat, then Yes",
    path: CHIEF,
    steps: [
      { do: "wait", ms: 1_000 },
      { do: "click", at: '[data-region="chief-place"]' },
      { do: "wait", ms: 1_500 },
      { do: "click", at: '[data-region="chief-news"] button.head', nth: 0 },
      { do: "wait", ms: 1_500 },
      { do: "click", at: '[data-region="channel-prompt"] .ink-btn', text: "Yes" },
      { do: "wait", ms: 1_500 },
    ],
  }),
  act({
    act: "A reaction",
    id: "post-react",
    screen: "Channel",
    state: "A post in Notes, then its first quick reaction",
    path: CHIEF,
    steps: [
      ...openProduct,
      { do: "click", at: '[data-region="workspace-tree"] .name', text: "Notes" },
      { do: "wait", ms: 1_500 },
      { do: "hover", at: '[data-region="channel-front"] .post', nth: 0 },
      { do: "click", at: '[role="toolbar"][aria-label="React"] button', nth: 0 },
      { do: "wait", ms: 1_500 },
    ],
  }),
  act({
    act: "Approve or Reject",
    id: "review-approve",
    screen: "Review",
    state: "Ren's edit to tags.ts, then Approve file",
    path: `${REN}?face=review`,
    steps: [
      { do: "wait", ms: 2_000 },
      { do: "click", at: ".ink-btn", text: "Approve file" },
      { do: "wait", ms: 1_500 },
    ],
  }),
  act({
    act: "Approve or Reject",
    id: "review-reject",
    screen: "Review",
    state: "Ren's edit to tags.ts, then Reject file and its confirm",
    path: `${REN}?face=review`,
    steps: [
      { do: "wait", ms: 2_000 },
      { do: "click", at: ".ink-btn", text: "Reject file" },
      { do: "wait", ms: 400 },
      { do: "click", at: ".ink-btn", text: "Reject? Press again" },
      { do: "wait", ms: 1_500 },
    ],
  }),
  act({
    act: "Add a folder",
    id: "add-folder",
    screen: "Sidebar",
    state: "The projects menu, then Add a folder, with the picker handing back one folder",
    path: CHIEF,
    steps: [
      { do: "wait", ms: 1_000 },
      { do: "click", at: '[data-region="side-top"] [aria-haspopup="menu"]' },
      { do: "wait", ms: 600 },
      { do: "click", at: '[role="menuitem"], .ink-menu__item', text: "Add a folder" },
      { do: "wait", ms: 1_500 },
    ],
  }),
  act({
    act: "Attach a file",
    id: "post-attach",
    screen: "Channel",
    state: "Notes' prompt, its +, Attach a file, then a picture through the file chooser",
    path: CHIEF,
    steps: [
      ...openProduct,
      { do: "click", at: '[data-region="workspace-tree"] .name', text: "Notes" },
      { do: "wait", ms: 1_500 },
      { do: "click", at: '[data-region="channel-prompt"] button[aria-label="Add to your message"]' },
      { do: "wait", ms: 400 },
      { do: "choose", at: '[role^="menuitem"]', text: "Attach a file", files: [PICTURE] },
      { do: "wait", ms: 1_500 },
    ],
  }),
  act({
    act: "Roll back",
    id: "git-rollback",
    screen: "Review",
    state: "Git's first changed file, tags.ts, then Roll back and its confirm",
    path: `${REN}?face=review`,
    steps: [
      ...openGit,
      { do: "click", at: ".ink-btn", text: "Roll back" },
      { do: "wait", ms: 400 },
      { do: "click", at: '.ink-btn[data-armed="true"]' },
      { do: "wait", ms: 1_500 },
    ],
  }),
  act({
    act: "Push",
    id: "git-push",
    screen: "Review",
    state: "Git's head with main ahead by one, then Push and its confirm",
    path: `${REN}?face=review`,
    steps: [
      ...openGit,
      { do: "click", at: 'button[aria-label="Show the git list"]' },
      { do: "wait", ms: 600 },
      { do: "click", at: "button", text: "Push to origin" },
      { do: "wait", ms: 400 },
      { do: "click", at: "button", text: "Push 1 commit? Press again" },
      { do: "wait", ms: 2_000 },
    ],
  }),
];
