import type { StoppedRow } from "~~/shared/types/conversation/stopped";
import { Faults } from "~~/shared/utils/conversation/fault";
import type { CardsAround, StoppedBatch, StoppedCard, StoppedLine } from "./kind";
import { Voices } from "./voice";

interface Stopped {
  batch?: StoppedBatch;
  rows: StoppedRow[];
}

type Went = Pick<StoppedLine, "note" | "state">;

const wentOf = (key: string, batch?: StoppedBatch): Went => {
  if (batch?.isSending) return { state: "sending" };
  const result = batch?.results[key];
  if (!result) return { state: "rest" };
  return result.isSent
    ? { state: "sent", note: "Sent" }
    : { state: "not", note: Faults.NOT_SENT[result.why ?? "moved"] };
};

const failedOf = ({ results, rows }: StoppedBatch): StoppedRow[] =>
  rows.filter(({ key }) => results[key]?.why === "failed");

const statusOf = (batch: StoppedBatch, lines: StoppedLine[]): string | undefined => {
  if (batch.isSending) return "Sending continue";
  const failed = failedOf(batch).length;
  if (failed) {
    const names = lines.map(({ name }) => name).join(", ");
    return `Sent continue to ${batch.rows.length - failed} of ${batch.total}, and ${names} didn't arrive`;
  }
  if (batch.total === 1) return undefined;
  const sent = lines.filter(({ state }) => state === "sent").length;
  return sent ? `Sent continue to ${sent} of ${batch.total}` : "Nothing was sent, because they all moved on";
};

/** One card for every conversation that stopped, and once Continue was pressed, for the ones it did not reach. */
const card = ({ batch, rows }: Stopped, around: CardsAround): StoppedCard[] => {
  const failed = batch ? failedOf(batch) : [];
  const shown = failed.length ? failed : (batch?.rows ?? rows);
  const lines = shown.map(({ key, words }): StoppedLine => ({
    key,
    ...Voices.ofSession(key, around),
    cause: Faults.shortOf(words),
    ...wentOf(key, batch),
  }));
  const [first] = lines;
  if (!first) return [];
  const isMany = lines.length > 1;
  const isMixed = new Set(lines.map(({ cause }) => cause)).size > 1;
  const count = plural(lines.length, "conversation");
  const [project, ...others] = new Set(lines.map((one) => one.project));
  const actOne = failed.length ? "Continue 1" : "Continue";
  return [
    {
      id: "stopped",
      kind: "stopped",
      at: new Date(Math.max(...shown.map(({ at }) => at))).toISOString(),
      ...(isMany
        ? { name: "Claude Code", where: count }
        : { name: first.name, speaker: first.speaker, where: first.where }),
      ...(others.length ? {} : filled({ project })),
      tag: "Stopped",
      text: isMixed ? `${count} stopped, for different causes` : first.cause,
      lines,
      act: isMany ? `Continue all ${lines.length}` : actOne,
      isMixed,
      status: batch && statusOf(batch, lines),
      isSending: !!batch?.isSending,
      pressable: failed.length ? failed : shown.filter(({ key }) => !batch?.results[key]),
    },
  ];
};

export const StoppedCards = { card };
