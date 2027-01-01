import type { IconName } from "@cela/design";
import { sortBy } from "es-toolkit";
import { PressButtons, type PressButton, type PressDeed, type PressValues, type PullAct } from "~~/shared/utils/press";

export interface PressLine {
  icon: IconName;
  isCode?: boolean;
  text: string;
}

export interface PressGiven {
  drawn?: PressValues;
  set?: PressValues;
}

type Kind = PressDeed["kind"];
type Reads = { [K in Kind]?: (deed: Extract<PressDeed, { kind: K }>, given: Required<PressGiven>) => PressLine };

const SHOWN_CHARS = 32;
const FIRST: Kind = "run";
const LAST: Kind = "tell";

const PULL: Record<PullAct, string> = {
  close: "Closes",
  merge: "Merges",
  rebase: "Rebases and merges",
  squash: "Squashes and merges",
};

const isShort = (value: string): boolean => value.length <= SHOWN_CHARS && !value.includes("\n");

// A long value stands in its own field above, and one that a drawing brings stands nowhere else.
const shownOf = ({ drawn, set }: Required<PressGiven>): PressValues => ({
  ...Object.fromEntries(Object.entries(set).filter(([, value]) => value && isShort(value))),
  ...drawn,
});

const sayOf = (words: string): PressLine => ({ icon: "message", text: `Says “${words}” as you` });

const READS: Reads = {
  open: ({ to }, given) => ({ icon: "arrowUpRight", text: `Opens ${PressButtons.fill(to, shownOf(given))}` }),
  pull: ({ act, of }) => ({ icon: "gitBranch", text: `${PULL[act]} ${of}` }),
  run: ({ command }, given) => ({
    icon: "terminal",
    isCode: true,
    text: PressButtons.fill(command, shownOf(given)),
  }),
  tell: ({ words }, { drawn, set }) => sayOf(PressButtons.fill(words, { ...set, ...drawn })),
  ticket: (deed) => ({
    icon: "ticket",
    text:
      deed.act === "create"
        ? `Creates “${deed.title}” in ${deed.in}`
        : `${deed.act === "close" ? "Closes" : "Starts"} ${deed.ticket}`,
  }),
};

const lineOf = <K extends Kind>(
  deed: Extract<PressDeed, { kind: K }>,
  given: Required<PressGiven>,
): PressLine | undefined => {
  const kind: K = deed.kind;
  return READS[kind]?.(deed, given);
};

const textOf = (deed: PressDeed): string => {
  if (deed.kind === "run") return deed.command;
  if (deed.kind === "tell") return deed.words;
  return deed.kind === "open" ? deed.to : "";
};

// The agent hears every value a drawing brings as the user's, so one that no line holds gets a line of its own.
const loose = (deeds: PressDeed[], drawn: PressValues): PressLine[] => {
  const held = new Set(deeds.flatMap((deed) => PressButtons.namesIn(textOf(deed))));
  return Object.entries(drawn)
    .filter(([name]) => !held.has(name))
    .map(([name, value]) => sayOf(`${name}: ${value}`));
};

/** What a press does and says as the user, in the order it happens, so nothing goes that was not on screen. */
const of = ({ deeds, label }: PressButton, { drawn = {}, set = {} }: PressGiven = {}): PressLine[] => {
  const given = { drawn, set };
  const isLabel = (deed: PressDeed): boolean =>
    deed.kind === "tell" && PressButtons.fill(deed.words, { ...set, ...drawn }) === label;
  const inOrder = sortBy(deeds, [({ kind }) => kind !== FIRST, ({ kind }) => kind === LAST]);
  return [
    ...inOrder.filter((deed) => !isLabel(deed)).flatMap((deed) => lineOf(deed, given) ?? []),
    ...loose(deeds, drawn),
  ];
};

export const PressLines = { of, sayOf };
