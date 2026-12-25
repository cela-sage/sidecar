import type { AppRelease, UpdatePress, UpdateStep, UpdateStepKind } from "~~/shared/types/update";

export interface NextVersion {
  version: string;
  /** What is so now, or what a press does. */
  line: string;
  press?: { label: string; does: UpdatePress };
  /** How much of it is here, from 0 to 1, while it downloads. */
  share?: number;
}

type Said = Omit<NextVersion, "version"> | undefined;
type Words = { [K in UpdateStepKind]: (step: UpdateStep<K>) => Said };

const megabytes = (bytes: number): number => Math.round(bytes / 1024 ** 2);

const sizeOf = ({ size, url }: AppRelease): string => `${megabytes(size)} MB from ${new URL(url).host}`;

const WORDS: Words = {
  off: () => undefined,
  current: () => undefined,
  available: ({ release }) => ({
    line: sizeOf(release),
    press: { label: "Update", does: "go" },
  }),
  downloading: ({ received, release }) => ({
    line: `${megabytes(received)} of ${sizeOf(release)}`,
    press: { label: "Cancel", does: "stop" },
    share: received / release.size,
  }),
  ready: () => ({ line: "Closes and opens again", press: { label: "Restart", does: "go" } }),
  installing: () => ({ line: "Restarting" }),
  failed: ({ isByHand, reason }) => ({
    line: reason,
    press: isByHand ? { label: "Download", does: "by-hand" } : { label: "Try again", does: "go" },
  }),
};

const wordsOf = <K extends UpdateStepKind>(step: UpdateStep<K>): Said => WORDS[step.kind](step);

const nextOf = (step: UpdateStep): NextVersion | undefined => {
  const said = wordsOf(step);
  return said && "release" in step ? { version: step.release.version, ...said } : undefined;
};

/** The words for Sidecar's own next version. */
export const UpdateWords = { nextOf };
