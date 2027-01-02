import type { ChatDetail } from "~~/shared/types/settings";
import type { AskedQuestion } from "~/stores/question";
import type { Speaker } from "~/utils/channel/cast";
import type { ConversationTurn } from "~/utils/conversation/turn/parse";
import type { ShellShown } from "~/utils/shell/look";
import type { ShellRun } from "~~/shared/types/shell";
import type { WorkedTurn } from "~~/shared/types/conversation/turn/state";
import type { Helper } from "~~/shared/types/helper";
import type { QuestionOption } from "~~/shared/types/question";
import { PressTold } from "~~/shared/utils/press/index.ts";
import { When } from "~~/shared/utils/when";
import { QuoteNotes, QuoteReactions } from "~~/shared/utils/quote";
import { AllowedCalls } from "./allowed.ts";
import { Asides, type Aside } from "./aside.ts";
import { atOf } from "./at.ts";
import { bareOf } from "./bare.ts";
import { fold, join } from "./fold.ts";
import { withHelpers } from "./helper.ts";

export interface SaidAnswers {
  by?: string;
  failure?: string;
  options: QuestionOption[];
}

export interface SaidBlock {
  kind: "said";
  key: string;
  turn: ConversationTurn;
  answers?: SaidAnswers;
  by?: Speaker;
  isNamed?: true;
  isBare?: true;
  isMarked?: true;
  isUnheard?: true;
  worked?: WorkedTurn;
}

export type ConversationBlock =
  | SaidBlock
  | { kind: "note"; key: string; turn: ConversationTurn; tip?: string }
  | { kind: "allowed"; key: string; turn: ConversationTurn; aim?: string }
  | { kind: "lead" | "summary" | "fault"; key: string; turn: ConversationTurn }
  | {
      kind: "you";
      key: string;
      turn: ConversationTurn;
      text: string;
      images: string[];
      media: SentMedia;
      isBare?: true;
      told?: PressTold;
    }
  | { kind: "aside"; key: string; at: number; aside: Aside; isJoined?: true }
  | { kind: "worked"; key: string; worked?: WorkedTurn; work?: ConversationTurn[] }
  | { kind: "ran"; key: string; line?: string; printed: string[] }
  | { kind: "asking"; key: string; ask: AskedQuestion }
  | { kind: "tools" | "group"; key: string; turns: ConversationTurn[] }
  | { kind: "helper"; key: string; at: number; helper: Helper }
  | { kind: "shell"; key: string; at: number; shown?: ShellShown; run?: ShellRun };

export interface SentMedia {
  pages: string[];
  paths: string[];
}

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

const ENGINE = /^Hook\(/;

const landedOf = ({ kind, out = "", shell, text }: ConversationTurn): ShellPlace[] => {
  const { exit, id, ms, startedAt } = shell ?? {};
  if (kind !== "shell-run" || !id || !startedAt) return [];
  return [{ id, startedAt, shown: { command: text, ms, output: { exit, stdout: out } } }];
};

const placesOf = ({ stream, runs }: Pick<BlocksOf, "stream" | "runs">): ShellPlace[] => {
  const landed = stream.flatMap(landedOf);
  const ids = new Set(landed.map(({ id }) => id));
  const going = runs.filter(({ id, message }) => !message && !ids.has(id));
  return [...going.map((run) => ({ id: run.id, startedAt: run.startedAt, run })), ...landed].toSorted(
    (one, other) => one.startedAt - other.startedAt,
  );
};

const placed = ({ id, run, shown, startedAt }: ShellPlace): ConversationBlock => ({
  kind: "shell",
  key: `ran-${id}`,
  at: startedAt,
  run,
  shown,
});

export interface ConversationBlocksShellOptions {
  out: ConversationBlock[];
  turn: ConversationTurn;
  id: string;
}

const typedOf = ({ out, turn, id }: ConversationBlocksShellOptions): void => {
  if (turn.kind === "shell-input") {
    out.push({ kind: "shell", key: id, at: turn.at, shown: { command: turn.text } });
    return;
  }
  const output = { stdout: turn.text, exit: turn.shell?.exit };
  const last = out.findLast((one) => one.kind === "shell" && !!one.shown && !one.shown.output);
  if (last?.kind === "shell" && last.shown) last.shown.output = output;
  else out.push({ kind: "shell", key: id, at: turn.at, shown: { output } });
};

const workedBlock = (one: WorkedTurn): ConversationBlock => ({ kind: "worked", key: `worked-${one.at}`, worked: one });

const quoted = ({ about, said }: PressTold): string =>
  QuoteNotes.textOf([{ source: "About your card:", quote: about, note: said }]);

const keyOf = ({ at, begunAt, isWriting, row }: ConversationTurn, nth: number): string => {
  if (begunAt || isWriting) return `written-${begunAt ?? at}`;
  return row ?? `${at}-${nth}`;
};

const spokenOf = (turn: ConversationTurn, key: string): ConversationBlock =>
  turn.role === "system" ? { kind: "note", key, turn } : { kind: "said", key, turn };

// A row older than the first loaded turn waits for its own page, so it goes in above and not under it.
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
    if (turn.via === "job") endGroup();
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
      const told = PressTold.parse(attached.text);
      const text = told ? quoted(told) : QuoteReactions.without(attached.text).trim();
      const isNod = !turn.joined && !turn.queued && QuoteReactions.isAlone(turn.text);
      const media = pasted.length ? { pages: [], paths: pasted } : { pages: attached.pages, paths: attached.paths };
      const isHeld = !!media.paths.length || !!media.pages.length;
      if (pasted.length && last?.kind === "you") {
        last.images.push(...pasted);
        last.media.paths.push(...pasted);
      } else if (isHeld || text || isNod)
        out.push({
          kind: "you",
          key: id,
          turn,
          text: pasted.length ? "" : text,
          images: [],
          media,
          ...filled({ told }),
        });
    } else if (turn.kind === "allowed") {
      out.push({ kind: "allowed", key: id, turn, ...filled({ aim: AllowedCalls.aimOf(turn, stream) }) });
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

const daysOf = (blocks: ConversationBlock[]): Map<string, string> => {
  const days = new Map<string, string>();
  let before = "";
  for (const block of blocks) {
    const at = atOf(block);
    const day = at ? When.named(at) : before;
    if (day !== before) days.set(block.key, day);
    before = day;
  }
  return days;
};

export const ConversationBlocks = { bareOf, daysOf, fold, join, of, withHelpers };
