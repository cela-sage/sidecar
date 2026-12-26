import type { UpdateEvent, UpdateEventKind, UpdateStep } from "../types/update.ts";

type Moves = { [K in UpdateEventKind]: (from: UpdateStep, event: UpdateEvent<K>) => UpdateStep };

// The exit code a test copy leaves by, so `pnpm try` opens it again as the next version.
const REOPENS = 64;

const order = new Intl.Collator("en", { numeric: true });

const isNewer = (candidate: string, than: string): boolean => order.compare(candidate, than) > 0;

const receivedOf = (from: UpdateStep): number => ("received" in from ? from.received : 0);

const MOVES: Moves = {
  none: () => ({ kind: "current" }),
  found: (from, { release, isHeld }) => {
    const isBusy = from.kind === "downloading" || from.kind === "installing";
    const isKnown = "release" in from && from.release.version === release.version;
    if (from.kind === "off" || isBusy || (isKnown && from.kind !== "broken")) return from;
    return isHeld
      ? { kind: "ready", release }
      : { kind: "downloading", release, received: isKnown ? receivedOf(from) : 0 };
  },
  received: (from, { bytes, leftMs }) =>
    "release" in from ? { kind: "downloading", release: from.release, received: bytes, leftMs } : from,
  broke: (from, { reason }) =>
    "release" in from ? { kind: "broken", release: from.release, received: receivedOf(from), reason } : from,
  downloaded: (from) => (from.kind === "downloading" ? { kind: "ready", release: from.release } : from),
  installing: (from) => ("release" in from ? { kind: "installing", release: from.release } : from),
  refused: (from, { reason }) => ("release" in from ? { kind: "failed", release: from.release, reason } : from),
};

const next = <K extends UpdateEventKind>(from: UpdateStep, event: UpdateEvent<K>): UpdateStep =>
  MOVES[event.kind](from, event);

/** The way to Sidecar's own next version. */
export const Update = { isNewer, next, REOPENS };
