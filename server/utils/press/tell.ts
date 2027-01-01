import { isEqual, uniq } from "es-toolkit";
import { Refusal } from "../../../lib/refusal.ts";
import type { PressOutcome, PressRecord } from "../../../shared/types/press.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { PressTold } from "../../../shared/utils/press/index.ts";
import { OwnPage } from "../artifact/own-page.ts";
import { deliver, type DeliverOptions } from "../conversation/reach/inbox.ts";
import { DELIVERY_WHY } from "../conversation/reach/why.ts";
import type { PressContext } from "./settle.ts";

export interface PressTelling {
  text: string;
  what: string;
  sender?: Pick<DeliverOptions, "fromPlugin" | "isAnswer">;
}

export interface PressAnswer extends Pick<PressTold, "about" | "more" | "said"> {
  hasResult?: boolean;
}

export interface PressDone {
  names: string[];
  record: PressRecord;
  was: PressRecord;
}

// With no sender the message lands signed by Sidecar, so the agent never reads it as the user's words.
const tell = async (
  { author, name, spot }: Pick<PressContext<unknown>, "author" | "name" | "spot">,
  { text, what, sender = {} }: PressTelling,
): Promise<void> => {
  const sent = await deliver({ key: author.key ?? spot.conversation, text, ...sender });
  if (!sent.delivered) throw new Refusal(`${what} did not reach ${name}, because ${DELIVERY_WHY[sent.reason]}`, 2);
};

// What a command printed is nobody's yes, so an answer that carries a result is not held for a turn of its own.
const answer = (context: PressContext<unknown>, { hasResult = false, ...told }: PressAnswer): Promise<void> => {
  const text = PressTold.textOf({ ...told, ...filled({ channel: context.ask.channel }) });
  return tell(context, { text, what: "the answer", sender: { fromPlugin: OwnPage.ORIGIN, isAnswer: !hasResult } });
};

const isKept = (outcome?: PressOutcome): outcome is PressOutcome =>
  outcome?.state === "done" || outcome?.state === "declined";

const saidOf = ({ said, line }: PressOutcome): string => uniq([said ?? line, line]).join(". ");

const answerOf = ({ names, record, was }: PressDone): PressAnswer | undefined => {
  if (isKept(record.card)) return { about: names.join(", "), said: saidOf(record.card) };
  const rows = Object.entries(record.rows).filter(([at, one]) => isKept(one) && !isEqual(one, was.rows[at]));
  const said = uniq(rows.map(([, one]) => saidOf(one))).join(", ");
  return said ? { about: rows.map(([at]) => names[Number(at)] ?? "").join(", "), said } : undefined;
};

// What the press does is done by now and waking its agent takes a while, so the page never waits for the telling.
const heard = (context: PressContext<unknown>, told: PressAnswer): void => {
  answer(context, told).catch((error: unknown) => console.error("[press] an agent was not told of a press", error));
};

const done = (context: PressContext<unknown>, made: PressDone): void => {
  const told = answerOf(made);
  if (told) heard(context, told);
};

export const PressTell = { answer, done, heard, tell };
