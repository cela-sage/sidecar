import type { ChatDetail } from "~~/shared/types/settings";
import type { AskedQuestion } from "~/stores/question";
import type { Speaker } from "~/utils/channel/cast";
import type { ConversationTurn } from "~/utils/conversation/turn/parse";
import type { ShellShown } from "~/utils/shell/look";
import type { ShellRun } from "~~/shared/types/shell";
import type { WorkedTurn } from "~~/shared/types/conversation/turn/state";
import type { Helper } from "~~/shared/types/helper";
import type { QuestionOption } from "~~/shared/types/question";
import { QuoteReactions } from "~~/shared/utils/quote";
import { Asides, type Aside } from "./aside.ts";
import { atOf, withElsewhere } from "./at.ts";
import { bareOf } from "./bare.ts";
import { fold, join } from "./fold.ts";
import { withHelpers } from "./helper.ts";

/** What can be pressed under words to answer them, with what the last press ran into. */
export interface SaidAnswers {
  failure?: string;
  options: QuestionOption[];
}

export interface SaidBlock {
  kind: "said";
  key: string;
  turn: ConversationTurn;
  answers?: SaidAnswers;
  /** Who said it, where more than one agent can. */
  by?: Speaker;
  /** They are not who the chat is with, so their name goes first. */
  isNamed?: true;
  /** Its words are all there is to it, with no message behind them to answer, copy or date. */
  isBare?: true;
  /** What a search or a link brought you to. */
  isMarked?: true;
  worked?: WorkedTurn;
}

export type ConversationBlock =
  | SaidBlock
  | { kind: "note"; key: string; turn: ConversationTurn; tip?: string }
  | { kind: "lead" | "summary" | "fault"; key: string; turn: ConversationTurn }
  | { kind: "you"; key: string; turn: ConversationTurn; text: string; images: string[]; isBare?: true }
  | { kind: "aside"; key: string; at: number; aside: Aside; isJoined?: true }
  | { kind: "worked"; key: string; worked?: WorkedTurn; work?: ConversationTurn[] }
  | { kind: "pictures"; key: string; paths: string[]; pages: string[] }
  | { kind: "ran"; key: string; line?: string; printed: string[] }
  | { kind: "asking"; key: string; ask: AskedQuestion }
  | { kind: "tools" | "group"; key: string; turns: ConversationTurn[] }
  | { kind: "helper"; key: string; at: number; helper: Helper }
  | { kind: "shell"; key: string; shown?: ShellShown; run?: ShellRun };

export interface BlocksOf {
  key: string;
  stream: ConversationTurn[];
  detail: ChatDetail;
  open: Partial<Record<string, AskedQuestion>>;
  runs: ShellRun[];
  worked?: WorkedTurn[];
  hasOlder?: boolean;
}

type ShellPlace = Pick<Extract<ConversationBlock, { kind: "shell" }>, "run" | "shown"> & {
  id: string;
  startedAt: number;
};

// A hook's receipt names the engine, which nobody acts on, so only the Verbose detail shows it.
const ENGINE = /^Hook\(/;

const landedOf = ({ kind, out = "", shell, text }: ConversationTurn): ShellPlace[] => {
  const { exit, id, ms, startedAt } = shell ?? {};
  if (kind !== "shell-run" || !id || !startedAt) return [];
  return [{ id, startedAt, shown: { command: text, ms, output: { exit, stdout: out } } }];
};

// A command draws where it started, since more can be said while it runs. One a message holds has its card there.
const placesOf = ({ stream, runs }: Pick<BlocksOf, "stream" | "runs">): ShellPlace[] => {
  const landed = stream.flatMap(landedOf);
  const ids = new Set(landed.map(({ id }) => id));
  const going = runs.filter(({ id, message }) => !message && !ids.has(id));
  return [...going.map((run) => ({ id: run.id, startedAt: run.startedAt, run })), ...landed].toSorted(
    (one, other) => one.startedAt - other.startedAt,
  );
};

const placed = ({ id, run, shown }: ShellPlace): ConversationBlock => ({ kind: "shell", key: `ran-${id}`, run, shown });

export interface ConversationBlocksShellOptions {
  out: ConversationBlock[];
  turn: ConversationTurn;
  id: string;
}

// A command typed after ! in the terminal, whose output Claude Code writes in a row of its own.
const typedOf = ({ out, turn, id }: ConversationBlocksShellOptions): void => {
  if (turn.kind === "shell-input") {
    out.push({ kind: "shell", key: id, shown: { command: turn.text } });
    return;
  }
  const output = { stdout: turn.text, exit: turn.shell?.exit };
  const last = out.findLast((one) => one.kind === "shell" && !!one.shown && !one.shown.output);
  if (last?.kind === "shell" && last.shown) last.shown.output = output;
  else out.push({ kind: "shell", key: id, shown: { output } });
};

const workedBlock = (one: WorkedTurn): ConversationBlock => ({ kind: "worked", key: `worked-${one.at}`, worked: one });

const keyOf = ({ at, begunAt, isWriting, row }: ConversationTurn, nth: number): string => {
  if (begunAt || isWriting) return `written-${begunAt ?? at}`;
  return row ?? `${at}-${nth}`;
};

const spokenOf = (turn: ConversationTurn, key: string): ConversationBlock =>
  turn.role === "system" ? { kind: "note", key, turn } : { kind: "said", key, turn };

// While a page before is unloaded, a Worked row or shell run older than the first loaded turn waits for its own page, so it goes in above with that page instead of under it.
// A block is known by the transcript row it stands in, and one the chat saw being written by when it began, so nothing that goes in above or takes its place moves it.
const of = ({ key, stream, detail, open, runs, worked = [], hasOlder }: BlocksOf): ConversationBlock[] => {
  const out: ConversationBlock[] = [];
  const from = (hasOlder && stream[0]?.at) || 0;
  const shells = placesOf({ stream, runs }).filter(({ run, startedAt }) => !run || startedAt >= from);
  const untold = worked.filter((one) => one.until >= from);
  let between: [ConversationTurn, string][] = [];
  const endGroup = (): void => {
    const [first] = between;
    if (first && between.some(([turn]) => turn.kind !== "note")) {
      out.push({ kind: "group", key: `group-${first[1]}`, turns: between.map(([turn]) => turn) });
    } else {
      out.push(...between.map(([turn, id]) => spokenOf(turn, id)));
    }
    between = [];
  };
  const sameAt = new Map<number, number>();
  for (const turn of stream) {
    const nth = sameAt.get(turn.at) ?? 0;
    sameAt.set(turn.at, nth + 1);
    if (turn.kind === "shell-run" || (detail === "answers" && isRun(turn))) continue;
    if (detail !== "verbose" && turn.kind === "note" && ENGINE.test(turn.text)) continue;
    if (detail === "verbose" ? turn.kind === "thinking" : isHookTalk(turn)) continue;
    const id = keyOf(turn, nth);
    while (shells[0] && shells[0].startedAt < turn.at) {
      const one = shells.shift();
      endGroup();
      if (one) out.push(placed(one));
    }
    while (untold[0] && untold[0].until < turn.at) {
      const one = untold.shift();
      endGroup();
      if (one) out.push(workedBlock(one));
    }
    const ask = turn.kind === "acting" && turn.tool === "AskUserQuestion" && turn.ref ? open[turn.ref] : undefined;
    if (detail === "default" && isStep(turn) && !ask) {
      between.push([turn, id]);
      continue;
    }
    endGroup();
    const last = out.at(-1);
    if (turn.kind === "shell-input" || turn.kind === "shell-output") {
      typedOf({ out, turn, id });
    } else if (turn.kind === "acting") {
      if (ask) out.push({ kind: "asking", key: id, ask });
      else if (last?.kind === "tools") last.turns.push(turn);
      else out.push({ kind: "tools", key: id, turns: [turn] });
    } else if (turn.kind === "command") {
      out.push({ kind: "ran", key: id, line: turn.text, printed: [] });
    } else if (turn.kind === "printed") {
      if (last?.kind === "ran") last.printed.push(turn.text);
      else out.push({ kind: "ran", key: id, printed: [turn.text] });
    } else if (turn.via === "channel") {
      const isJoined = turn.joined || turn.queued;
      out.push({
        kind: "aside",
        key: id,
        at: turn.at,
        aside: Asides.of(turn.text),
        ...(isJoined ? { isJoined: true } : {}),
      });
    } else if (turn.role === "user") {
      const pasted = PastedImages.sourcesOf(turn.text);
      const attached = AttachedFiles.mediaOf(
        AttachedFiles.without(
          turn.text,
          (turn.picked ?? []).flatMap((one) => one.picture ?? []),
        ),
      );
      const text = QuoteReactions.without(attached.text).trim();
      if (pasted.length && last?.kind === "you") last.images.push(...pasted);
      const isNod = !turn.joined && !turn.queued && QuoteReactions.isAlone(turn.text);
      if (!pasted.length && (text || isNod)) out.push({ kind: "you", key: id, turn, text, images: [] });
      const [paths, pages] = pasted.length ? [pasted, []] : [attached.paths, attached.pages];
      if (paths.length || pages.length) out.push({ kind: "pictures", key: `${id}-pictures`, paths, pages });
    } else if (turn.kind === "lead") out.push({ kind: "lead", key: id, turn });
    else if (turn.kind === "summary") out.push({ kind: "summary", key: id, turn });
    else if (turn.kind === "fault" && turn.fault) out.push({ kind: "fault", key: id, turn });
    else if (turn.role === "system") out.push({ kind: "note", key: id, turn });
    else out.push({ kind: "said", key: id, turn });
  }
  endGroup();
  out.push(...untold.map(workedBlock));
  const claimed = new Set(out.flatMap((block) => (block.kind === "asking" ? [block.ask.ref] : [])));
  for (const ask of Object.values(open)) {
    if (ask?.key === key && !claimed.has(ask.ref)) out.push({ kind: "asking", key: ask.ref, ask });
  }
  out.push(...shells.map(placed));
  return out;
};

const QUIET_MS = 60 * 60 * 1000;

/** The time each block opens a new stretch of talk with, after an hour of quiet. */
const timesOf = (blocks: ConversationBlock[]): Map<string, number> => {
  const times = new Map<string, number>();
  let before = 0;
  for (const block of blocks) {
    const at = atOf(block);
    if (!at) continue;
    if (at - before > QUIET_MS) times.set(block.key, at);
    before = at;
  }
  return times;
};

export const ConversationBlocks = { bareOf, fold, join, of, timesOf, withElsewhere, withHelpers };
