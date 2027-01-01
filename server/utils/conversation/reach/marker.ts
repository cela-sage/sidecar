import * as Events from "../../../db/events.ts";
import { SignedRelay } from "../../../../shared/utils/conversation/relay.ts";
import { filled } from "../../../../shared/utils/filled.ts";
import { Faces } from "../list/avatar.ts";

export interface Envelope {
  text: string;
  slug?: string;
  from?: string;
}

const PEER_NOTE = "This came from another Claude session";
// cc-sidecar and mode-relay v1 are what Sidecar sent before, and older transcripts still hold them.
const MARKER = /\[\[(?:sidecar|cc-sidecar|mode-relay v1)(?: slug=[A-Za-z0-9._-]+)?(?: from=[0-9a-f]{8})?\]\]\n?/;
// The separator after the colon is a space in some builds and a newline in others.
const WRAP = /^Another Claude session sent a message:\s*/;
// Claude Code puts it above what the mod submits as its own, which then opens on who signed it.
const OWN = /^The sidecar plugin sent a message:\s*(?=Sidecar:\n)/;

export const marked = ({ text, slug, from }: Envelope): string => {
  const fields = [...(slug ? [`slug=${slug}`] : []), ...(from ? [`from=${from}`] : [])];
  return `[[${["sidecar", ...fields].join(" ")}]]\n${text}`;
};

// The mod reads a marker at the head as Sidecar's own, so a caller who is not the page can't be let through with one.
export const claimsMarker = (text: string): boolean => text.trimStart().search(MARKER) === 0;

export const signed = ({ text, from }: Pick<Envelope, "text" | "from">): string => {
  if (!from) return text;
  const name = Faces.all().get(from)?.name;
  return SignedRelay.format({ by: name ? `${name} ${from}` : from, words: text });
};

export const BRIEF_CLOSING = "End your turn in at most two plain sentences.";

export const bySidecar = (text: string): string => SignedRelay.format({ by: SignedRelay.SIDECAR, words: text });

// The harness records a queued copy and a wrapped one; only normalised do the two compare equal.
export const plain = (text: string): string => {
  const body = text.replace(WRAP, "");
  if (!MARKER.test(body)) return text.replace(OWN, "");
  const stripped = body.replace(MARKER, "");
  const cut = stripped.lastIndexOf(PEER_NOTE);
  return (cut < 0 ? stripped : stripped.slice(0, cut)).trim();
};

// A failed record never fails the send it describes, since the message already landed.
export const recorded = ({ to, from, text, slug }: Envelope & { to?: string }): void => {
  if (!from || !to || from === to) return;
  try {
    Events.publish({ topic: "relay.sent", key: from, data: { from, to, text, ...filled({ slug }) } });
  } catch (error) {
    console.error(`[relay] could not record ${from} to ${to}`, error);
  }
};
