import type { ClaudeState } from "~~/shared/types/claude";
import type { Download } from "~~/shared/types/download";

/** What Chief of Staff says about the agents still on an older Claude Code. */
export interface ClaudeOffer {
  ask: string;
  /** What the button says, which is there only while it waits on the user. */
  label?: string;
}

const AGREED: ClaudeOffer = { ask: "Got it. Each one restarts once it is done." };

const askOf = (behind: number): ClaudeOffer =>
  behind === 1
    ? { ask: "1 agent is still on the old one. It finishes first, and remembers everything.", label: "Restart it" }
    : {
        ask: `${behind} agents are still on the old one. They finish first, and remember everything.`,
        label: "Restart them",
      };

const NAMED = 2;

const failedOf = (names: string[]): ClaudeOffer => ({
  ask: `${names.length > NAMED ? plural(names.length, "agent") : andList(names)} did not restart on it.`,
  label: "Try again",
});

/** What waits, where `names` are the agents whose restart did not work. */
const offerOf = (
  { agreed, behind, installed, restarting }: ClaudeState,
  names: string[] = [],
): ClaudeOffer | undefined => {
  if (restarting) return { ask: `Restarting, ${restarting} to go.` };
  if (names.length) return failedOf(names);
  return behind && agreed !== installed?.version ? askOf(behind) : undefined;
};

export interface ClaudeLine {
  version: string;
  isAgreed: boolean;
  hasFailed: boolean;
}

const lineOf = ({ hasFailed, isAgreed, version }: ClaudeLine): string => {
  if (hasFailed) return `Did not restart on ${version}`;
  return isAgreed ? `Restarts on ${version}` : `Claude Code ${version} is ready`;
};

interface ClaudeNews {
  download?: Download;
  offer?: ClaudeOffer;
}

const detailOf = (state: ClaudeState, { download, offer }: ClaudeNews): string | undefined => {
  const version = state.installed?.version;
  const next = ClaudeVersion.pending(state);
  if (!version) return undefined;
  if (next) return `${version}, and ${next} ${state.isUpdating ? Downloads.stateOf(download) : "is out"}`;
  return offer ? `${version}${offer.label ? ", and" : "."} ${offer.ask}` : version;
};

/** The words for Claude Code's versions. */
export const ClaudeWords = { AGREED, detailOf, lineOf, offerOf };
