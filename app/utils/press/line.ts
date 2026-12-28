import type { IconName } from "@cela/design";
import { PressButtons, type PressButton, type PressDeed, type PressValues, type PullAct } from "~~/shared/utils/press";

export interface PressLine {
  icon: IconName;
  isCode?: boolean;
  text: string;
}

type Kind = PressDeed["kind"];
type Reads = { [K in Kind]?: (deed: Extract<PressDeed, { kind: K }>, values: PressValues) => PressLine };

const SHOWN_CHARS = 32;

const PULL: Record<PullAct, string> = {
  close: "Closes",
  merge: "Merges",
  rebase: "Rebases and merges",
  squash: "Squashes and merges",
};

const isShort = (value: string): boolean => value.length <= SHOWN_CHARS && !value.includes("\n");

const shortOf = (values: PressValues): PressValues =>
  Object.fromEntries(Object.entries(values).filter(([, value]) => value && isShort(value)));

const READS: Reads = {
  open: ({ to }) => ({ icon: "arrowUpRight", text: `Opens ${to}` }),
  pull: ({ act, of }) => ({ icon: "gitBranch", text: `${PULL[act]} ${of}` }),
  run: ({ command }, values) => ({
    icon: "terminal",
    isCode: true,
    text: PressButtons.fill(command, shortOf(values)),
  }),
  ticket: (deed) => ({
    icon: "ticket",
    text:
      deed.act === "create"
        ? `Creates “${deed.title}” in ${deed.in}`
        : `${deed.act === "close" ? "Closes" : "Starts"} ${deed.ticket}`,
  }),
};

const lineOf = <K extends Kind>(deed: Extract<PressDeed, { kind: K }>, values: PressValues): PressLine | undefined => {
  const kind: K = deed.kind;
  return READS[kind]?.(deed, values);
};

/** What a press does, in the order it happens, so nothing runs that was not on screen. */
const of = ({ deeds }: PressButton, values: PressValues = {}): PressLine[] =>
  deeds.flatMap((deed) => lineOf(deed, values) ?? []);

export const PressLines = { of };
