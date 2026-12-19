import { Reminder, type MidTurn } from "../../shared/utils/conversation/reminder";

// cc-sidecar and mode-relay v1 are what Sidecar sent before, and a queued delivery can still carry them.
const MARKER = /^\[\[(?:sidecar|cc-sidecar|mode-relay v1)(?: slug=[A-Za-z0-9._-]+)?(?: from=[0-9a-f]{8})?\]\]\n?/;
// Claude Code puts these around a peer delivery when it stores the row, after session.receive has run.
const FRAME_HEAD = /^Another Claude session sent a message:\s*/;
const FRAME_NOTE = "\n\nThis came from another Claude session";
const MID_TURN_HEAD = /^<system-reminder( [^>]*)?>\s*Another Claude session sent a message while you were working:\s*/;

// The from_plugins only the server sets, and only for a request with the page's own Origin.
const PAGE = "sidecar-page";
const CHANNEL = "sidecar-channel-user";

export const Relay = {
  PAGE,
  CHANNEL,

  isHis: (plugin?: string): boolean => plugin === PAGE || plugin === CHANNEL,

  // Claude Code escapes a closing reminder tag in a peer's words when it puts them in a reminder, so what the mod kept compares escaped the same way.
  asFramed: (words: string): string =>
    words
      .replaceAll(/<\s*\/\s*system-reminder\s*>/gi, "&lt;/system-reminder&gt;")
      .replaceAll(/<(?=\s*\/\s*system-reminder\b)/gi, "&lt;"),

  /** The user's own words when this is a delivery from Sidecar, with the marker gone. */
  unwrap(text: string): string | undefined {
    const body = text.trim();
    return MARKER.test(body) ? body.replace(MARKER, "").trim() : undefined;
  },

  // The harness appends its note last, so an earlier copy is one the user quoted.
  unframe(row: string): string | undefined {
    if (!FRAME_HEAD.test(row)) return undefined;
    const inner = row.replace(FRAME_HEAD, "");
    const cut = inner.lastIndexOf(FRAME_NOTE);
    return (cut < 0 ? inner : inner.slice(0, cut)).trim();
  },

  // With no note this is a frame we don't know, so it stays as Claude Code wrote it.
  unframeMidTurn(row: string): MidTurn | undefined {
    const [head, attributes = ""] = MID_TURN_HEAD.exec(row) ?? [];
    const cut = row.lastIndexOf(FRAME_NOTE);
    return head && cut >= 0 ? { words: row.slice(head.length, cut).trim(), attributes } : undefined;
  },

  typedMidTurn: Reminder.typed,
};
