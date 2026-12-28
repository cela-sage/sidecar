import { SidecarConfig } from "../../../lib/config.ts";
import { Refusal } from "../../../lib/refusal.ts";
import type { Delivery, LiveSession } from "../../../shared/types/conversation/status.ts";
import type { BlockedRow } from "../../../shared/types/permission.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { BlockedWords } from "../../../shared/utils/permission.ts";
import { PullRequests } from "../../../shared/utils/pull-request.ts";
import { Seated } from "../../../shared/utils/seated.ts";
import { fenced, shorten } from "../../../shared/utils/text.ts";
import { SameAsks } from "../asks/same.ts";
import { Asks } from "../asks/store.ts";
import { sessionOf } from "../conversation/list/index.ts";
import { Moves } from "../conversation/list/move.ts";
import { deliver } from "../conversation/reach/inbox.ts";
import { DELIVERY_WHY } from "../conversation/reach/why.ts";
import type { IssueAnswer, IssueAnswered } from "../issue/answer.ts";
import { Issues, type Issue } from "../issue/raise.ts";
import { NoticeFeeds } from "../notice/feed.ts";
import { OpenQuestions } from "../question/open.ts";
import { namesOf } from "../wrap/names.ts";
import { Blocked, type BlockedHeard } from "./blocked.ts";
import { BlockedCalls, type BlockedCall } from "./calls.ts";

export interface BlockedRaise {
  id: string;
  call: BlockedCall;
  isAgain?: boolean;
}

export interface BlockedTake {
  key: string;
  numbers: number[];
}

type Dialog = NonNullable<BlockedCall["dialog"]>;

const RUN = "Let it run";
const NO = "No";
const LINE_CHARS = 100;
const TOLD = "A press on it runs the call or drops it, so where they answer in words, point them to its two buttons.";

const askerOf = (key: string): LiveSession | undefined => {
  const session = sessionOf(Moves.latest(key));
  return session?.seat.role === "EA" ? undefined : session;
};

const quoted = (call: string): string => (/[\n`]/.test(call) ? fenced(call, "sh") : `\`${call}\``);

const textOf = ({ call: { aim, key, shown }, isAgain }: BlockedRaise): string => {
  const asker = askerOf(key);
  const at = aim ? `"${aim}"` : "this";
  const asked = isAgain ? " again, even after your yes. Once more?" : ". OK to run it?";
  return `Auto mode stopped ${asker ? namesOf([asker]) : "me"} at ${at}${asked}\n\n${quoted(shown)}`;
};

const raise = async ({ call, id, isAgain }: BlockedRaise): Promise<void> => {
  if (!call.dialog && BlockedCalls.about(call.command)) return;
  const script = { text: textOf({ call, id, isAgain }), options: [RUN, NO], told: TOLD };
  await Issues.raise({ ...BlockedCalls.spotOf(id), facts: call, script });
  Asks.changed();
};

const heard = async (stopped: BlockedHeard): Promise<void> => {
  const { command, id, state } = Blocked.heard(stopped);
  const { input, key, tool } = stopped;
  const shown = BlockedWords.shownOf(tool, input);
  const call = { key, command, shown, ...filled({ aim: BlockedWords.aimOf(input) }) };
  await raise({ id, call, isAgain: state === "refused" });
};

const send = async (key: string, text: string): Promise<void> => {
  const sent = await deliver({ key: Moves.latest(key), text });
  if (!sent.delivered) console.error(`[blocked] ${key} did not hear the answer: ${DELIVERY_WHY[sent.reason]}`);
};

// The calls that other agents were stopped at since, about the PR of this one, which the user was never asked about.
const coveredBy = ({ about, at, facts }: Issue<BlockedCall>): BlockedRow[] =>
  Blocked.list().filter(
    (row) =>
      row.id !== about &&
      row.at >= at &&
      row.state === "blocked" &&
      !row.isGone &&
      !BlockedCalls.of(row.id) &&
      PullRequests.isShared(row.command, facts.command),
  );

const settle = async (issue: Issue<BlockedCall>, line: string): Promise<void> => {
  const covered = coveredBy(issue);
  NoticeFeeds.settle(SameAsks.coveredBy(issue.facts.command), "done");
  Asks.changed();
  const asker = askerOf(issue.facts.key);
  const whose = asker ? `${Seated.nameOf(asker)}'s` : "Chief of Staff's";
  for (const { command, id, key } of covered) {
    Blocked.dismiss(id);
    const text = `Auto mode stopped you at "${shorten(command, LINE_CHARS)}", and ${whose} call about the same PR has its answer: "${line}". So yours is settled too: do not run it, and look at where the PR stands before anything else.`;
    await send(key, text);
  }
};

const over = async (id: string, line: string): Promise<void> => {
  const issue = BlockedCalls.of(id);
  if (!issue) return;
  await Issues.over({ ...BlockedCalls.spotOf(id), line });
  await settle(issue, line);
};

const ran = (key: string, command: string): Promise<void> => over(Blocked.ran(key, command), "It ran");

const approve = async (id: string): Promise<Delivery> => {
  const sent = await Blocked.approve(id);
  if (sent.delivered) await over(id, RUN);
  return sent;
};

const tellNo = async (id: string, { key, shown }: BlockedCall): Promise<void> => {
  Blocked.dismiss(id);
  await send(
    key,
    `${SidecarConfig.userAtStart()} said no to the call that auto mode stopped you at, "${shorten(shown, LINE_CHARS)}". Do not run it or anything that does the same, and go on without it.`,
  );
};

const dismiss = async (id: string): Promise<void> => {
  const issue = BlockedCalls.of(id);
  if (issue) await tellNo(id, issue.facts);
  else Blocked.dismiss(id);
  await over(id, NO);
};

const letRun = async (id: string): Promise<void> => {
  const sent = await Blocked.approve(id);
  if (!sent.delivered) throw new Refusal(`It didn't go through, because ${DELIVERY_WHY[sent.reason]}`);
};

const give = async ({ no, question, ref, yes }: Dialog, pick: string): Promise<IssueAnswered> => {
  Issues.answered(BlockedCalls.spotOf(ref));
  const isTaken = await OpenQuestions.give({ ref, answers: { [question]: pick === RUN ? yes : no } });
  return { line: isTaken ? pick : "It no longer waited for this" };
};

const answer = async ({ about: id, pick }: IssueAnswer): Promise<IssueAnswered | undefined> => {
  const issue = BlockedCalls.of(id);
  if (!issue || ![RUN, NO].includes(pick)) return undefined;
  if (issue.facts.dialog) return give(issue.facts.dialog, pick);
  await (pick === RUN ? letRun(id) : tellNo(id, issue.facts));
  Issues.answered(BlockedCalls.spotOf(id));
  await settle(issue, pick);
  return { line: pick };
};

interface Waiting {
  id: string;
  line: string;
  issue?: Issue<BlockedCall>;
}

const isOf = (given: string, key: string): boolean => Moves.latest(given) === Moves.latest(key);

const waitsOf = (given: string): Waiting[] => {
  const raised = BlockedCalls.open().filter(({ facts }) => !facts.dialog);
  const own = raised.filter(({ facts }) => isOf(given, facts.key));
  const covered = raised.flatMap(coveredBy).filter(({ key }) => isOf(given, key));
  return [
    ...own.map((issue) => ({ id: issue.about, line: issue.facts.aim ?? issue.facts.shown, issue })),
    ...covered.map(({ id, what }) => ({ id, line: what })),
  ].map((one) => ({ ...one, line: shorten(one.line, LINE_CHARS) }));
};

const list = (key: string): string[] => waitsOf(key).map(({ line }) => line);

const withdraw = async (issue: Issue<BlockedCall>): Promise<void> => {
  const { about: id, facts } = issue;
  const [next] = coveredBy(issue);
  const asker = askerOf(facts.key);
  const line = asker ? `${Seated.nameOf(asker)} no longer needs it` : "No longer needed";
  await Issues.over({ ...BlockedCalls.spotOf(id), line, isTakenBack: true });
  if (!next) return Asks.changed();
  const { command, id: nextId, key, what } = next;
  const aim = what === command ? undefined : what;
  await raise({ id: nextId, call: { key, command, shown: command, ...filled({ aim }) } });
};

/** An agent that found another way takes its call back, so the user never answers for something nobody needs. */
const takeBack = async ({ key, numbers }: BlockedTake): Promise<string[]> => {
  const waiting = waitsOf(key);
  if (!waiting.length) throw new Refusal("no call of yours waits for an answer", 2);
  if (!numbers.length && waiting.length > 1)
    throw new Refusal("more than one waits, so name it by its number in `sidecar blocked`", 2);
  const taken = numbers.length ? waiting.filter((_, at) => numbers.includes(at + 1)) : waiting;
  if (!taken.length) throw new Refusal(`no call of yours has the number ${numbers.join(" or ")}`, 2);
  for (const { id, issue } of taken) {
    Blocked.dismiss(id);
    if (issue) await withdraw(issue);
  }
  return taken.map(({ line }) => line);
};

export const BlockedAsk = { answer, approve, dismiss, heard, list, over, raise, ran, takeBack };
