import type { ShotState } from "../state.ts";
import { At, Path } from "./at.ts";

const SCREEN = "Conversation";

export const conversation: ShotState[] = [
  { id: "edits", screen: SCREEN, state: "A conversation with edits, at rest", path: Path.edits },
  { id: "at-rest", screen: SCREEN, state: "Jude's conversation at rest, at its newest turn", path: Path.chat },
  {
    id: "scrolled",
    screen: SCREEN,
    state: "Scrolled up a little, text running under the head",
    path: Path.chat,
    steps: [{ do: "scroll", at: At.scroll, to: -900 }],
  },
  {
    id: "start",
    screen: SCREEN,
    state: "Scrolled to the start of the conversation",
    path: Path.edits,
    steps: [
      { do: "scroll", at: At.scroll, to: -100_000 },
      { do: "wait", ms: 1_500 },
      { do: "scroll", at: At.scroll, to: -100_000 },
    ],
  },
  {
    id: "reply-hover",
    screen: SCREEN,
    state: "A reply hovered, its actions",
    path: Path.chat,
    steps: [{ do: "hover", at: At.reply, nth: 0 }],
  },
  {
    id: "copy-hover",
    screen: SCREEN,
    state: "A reply's copy button hovered, its tooltip",
    path: Path.chat,
    steps: [
      { do: "hover", at: At.reply, nth: 0 },
      { do: "hover", at: At.copy, nth: 0 },
    ],
  },
  {
    id: "tool-hover",
    screen: SCREEN,
    state: "A finished tool row hovered",
    path: Path.chat,
    steps: [{ do: "hover", at: At.tools, nth: 0 }],
  },
  {
    id: "tool-open",
    screen: SCREEN,
    state: "A finished tool row opened",
    path: Path.chat,
    steps: [{ do: "click", at: At.tools, nth: 0 }],
  },
  {
    id: "tool-key",
    screen: SCREEN,
    state: "A finished tool row focused from the keyboard",
    path: Path.chat,
    steps: [{ do: "focus", at: At.tools, nth: 0 }],
  },
  {
    id: "mention",
    screen: SCREEN,
    state: "A mention card from a channel, with its thread button",
    path: Path.chat,
    steps: [{ do: "scroll", at: At.mention, to: 0 }],
  },
  {
    id: "mention-thread-hover",
    screen: SCREEN,
    state: "A mention card's Open thread hovered",
    path: Path.chat,
    steps: [{ do: "hover", at: At.openThread, nth: 0 }],
  },
  {
    id: "worked-hover",
    screen: SCREEN,
    state: "A turn's worked line hovered",
    path: Path.chat,
    steps: [{ do: "hover", at: At.worked, nth: 0 }],
  },
  {
    id: "ticket-tag",
    screen: SCREEN,
    state: "A ticket tag inside a reply, on the line of the text",
    path: Path.chat,
    steps: [{ do: "scroll", at: At.ticketTag, to: 0 }],
  },
  {
    id: "ticket-tag-hover",
    screen: SCREEN,
    state: "A ticket tag hovered",
    path: Path.chat,
    steps: [{ do: "hover", at: At.ticketTag, nth: 0 }],
  },
  {
    id: "channel-tag-hover",
    screen: SCREEN,
    state: "A channel tag hovered",
    path: Path.chat,
    steps: [{ do: "hover", at: At.channelTag, nth: 0 }],
  },
  {
    id: "chat-menu",
    screen: SCREEN,
    state: "The conversation menu open on an offline conversation",
    path: Path.chat,
    steps: [{ do: "click", at: At.conversationMenu }],
  },
  {
    id: "chat-menu-row-hover",
    screen: SCREEN,
    state: "The conversation menu open, an action hovered",
    path: Path.chat,
    steps: [
      { do: "click", at: At.conversationMenu },
      { do: "hover", at: At.menuRow, text: "Rename" },
    ],
  },
  {
    id: "chat-menu-rename",
    screen: SCREEN,
    state: "The conversation menu renaming in place",
    path: Path.chat,
    steps: [
      { do: "click", at: At.conversationMenu },
      { do: "click", at: At.menuRow, text: "Rename" },
    ],
  },
  {
    id: "chat-menu-context-offline",
    screen: SCREEN,
    state: "The conversation menu offline, its Context row hovered and the reason beside the menu",
    path: Path.chat,
    steps: [
      { do: "click", at: At.conversationMenu },
      { do: "hover", at: At.menuRow, text: "Context" },
    ],
  },
  {
    id: "chat-menu-online",
    screen: SCREEN,
    state: "The conversation menu open on an online conversation",
    path: Path.online,
    steps: [{ do: "click", at: At.conversationMenu }],
  },
  {
    id: "chat-menu-context",
    screen: SCREEN,
    state: "The conversation menu showing the context panel in place",
    path: Path.online,
    steps: [
      { do: "click", at: At.conversationMenu },
      { do: "click", at: At.menuRow, text: "Context" },
    ],
  },
];
