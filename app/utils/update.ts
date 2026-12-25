import type { Download } from "~~/shared/types/download";
import type { UpdatePress, UpdateStep, UpdateStepKind } from "~~/shared/types/update";

export interface NextVersion {
  version: string;
  /** How far it is, said after its version. */
  state: string;
  /** What of it is here, until all of it is. */
  download?: Download;
  /** What Chief of Staff says once it waits on the user. */
  ask?: string;
  press?: { label: string; does: UpdatePress };
}

type Said = Omit<NextVersion, "version"> | undefined;
type Words = { [K in UpdateStepKind]: (step: UpdateStep<K>, busy: number) => Said };

const downloadOf = ({ leftMs, received, release }: UpdateStep<"downloading">): Download => ({
  from: new URL(release.url).host,
  leftMs,
  loaded: received,
  total: release.size,
  version: release.version,
});

const CALM = "everyone keeps working";

// The agents run on their own, while a terminal is held by the server that restarts.
const stopping = (busy: number): string =>
  busy ? ` Only what runs in your ${busy === 1 ? "terminal" : plural(busy, "terminal")} stops.` : "";

const WORDS: Words = {
  off: () => undefined,
  current: () => undefined,
  downloading: (step) => {
    const download = downloadOf(step);
    return { state: Downloads.stateOf(download), download };
  },
  broken: ({ reason, received, release }) => ({
    state: `is paused. ${reason}, and it goes on by itself soon`,
    download: downloadOf({ kind: "downloading", received, release }),
    press: { label: "Try now", does: "again" },
  }),
  ready: (_step, busy) => ({
    state: "is ready",
    ask: `Restart when you like, ${CALM}.${stopping(busy)}`,
    press: { label: "Restart", does: "restart" },
  }),
  installing: () => ({ state: "is ready", ask: `Restarting, ${CALM}.` }),
  failed: ({ reason }) => ({ state: "is out", ask: `${reason}.`, press: { label: "Download", does: "by-hand" } }),
};

const wordsOf = <K extends UpdateStepKind>(step: UpdateStep<K>, busy: number): Said => WORDS[step.kind](step, busy);

/** The next version in words, where `busy` counts the terminals that something runs in. */
const nextOf = (step: UpdateStep, busy: number): NextVersion | undefined => {
  const said = wordsOf(step, busy);
  return said && "release" in step ? { version: step.release.version, ...said } : undefined;
};

/** The words for Sidecar's own next version. */
export const UpdateWords = { nextOf };
