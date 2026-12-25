import type { UpdatePress, UpdateStep, UpdateStepKind } from "~~/shared/types/update";

export interface NextVersion {
  version: string;
  /** How far it is, said after its version. */
  state: string;
  /** What Chief of Staff says once it waits on the user. */
  ask?: string;
  press?: { label: string; does: UpdatePress };
}

type Said = Omit<NextVersion, "version"> | undefined;
type Words = { [K in UpdateStepKind]: (step: UpdateStep<K>, busy: number) => Said };

const megabytes = (bytes: number): number => Math.round(bytes / 1024 ** 2);

const CALM = "everyone keeps working";

// The agents run on their own, while a terminal is held by the server that restarts.
const stopping = (busy: number): string =>
  busy ? ` Only what runs in your ${busy === 1 ? "terminal" : plural(busy, "terminal")} stops.` : "";

const WORDS: Words = {
  off: () => undefined,
  current: () => undefined,
  downloading: ({ received, release: { size, url } }) => ({
    state: `is downloading, ${megabytes(received)} of ${megabytes(size)} MB from ${new URL(url).host}`,
  }),
  broken: ({ reason }) => ({
    state: `is out. ${reason}, so Sidecar tries again by itself`,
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
