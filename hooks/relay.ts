// cc-sidecar and mode-relay v1 are what the sidecar sent before, and a queued delivery can still carry them.
const MARKER = /^\[\[(?:sidecar|cc-sidecar|mode-relay v1)(?: slug=[A-Za-z0-9._-]+)?(?: from=[0-9a-f]{8})?\]\]\n?/
// Claude Code puts these around a peer delivery when it stores the row, after session.receive has run.
const FRAME_HEAD = /^Another Claude session sent a message:\s*/
const FRAME_NOTE = '\n\nThis came from another Claude session'
const MID_TURN_HEAD = /^<system-reminder>\s*Another Claude session sent a message while you were working:\s*/

// The from_plugin only the server sets, and only for a request with the page's own Origin.
const PAGE = 'sidecar-page'

export const Relay = {
  PAGE,

  /** the user's own words when this is a delivery from the sidecar, with the marker gone. */
  unwrap(text: string): string | undefined {
    const body = text.trim()
    return MARKER.test(body) ? body.replace(MARKER, '').trim() : undefined
  },

  unframe(row: string): string | undefined {
    if (!FRAME_HEAD.test(row)) return undefined
    const inner = row.replace(FRAME_HEAD, '')
    // The harness appends its note last, so an earlier copy is one the user quoted.
    const cut = inner.lastIndexOf(FRAME_NOTE)
    return (cut < 0 ? inner : inner.slice(0, cut)).trim()
  },

  // With no note this is a frame we don't know, so it stays as Claude Code wrote it.
  unframeMidTurn(row: string): string | undefined {
    const cut = row.lastIndexOf(FRAME_NOTE)
    return MID_TURN_HEAD.test(row) && cut >= 0 ? row.slice(0, cut).replace(MID_TURN_HEAD, '').trim() : undefined
  },

  /** Word for word what Claude Code gives the model when the user types during a turn at his terminal. */
  typedMidTurn(words: string): string {
    return `<system-reminder>\nThe user sent a new message while you were working:\n${words}\n\nThis is how Claude Code surfaces messages the user sends mid-turn — within the running turn, often alongside the next tool result, rather than as a separate conversation turn. Address the message above as you continue this turn.\n</system-reminder>`
  },
}
