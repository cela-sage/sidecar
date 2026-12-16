import type { ChatDetail } from "~/composables/conversation/detail";
import type { AskedQuestion } from "~/stores/question";
import type { ConversationTurn } from "~/utils/conversation/turn/parse";
import type { ShellShown } from "~/utils/shell/look";
import type { ShellRun } from "~~/shared/types/shell";
import type { WorkedTurn } from "~~/shared/types/board";
import type { NoteHint } from "~~/shared/utils/channel";
import { SignedRelay } from "~~/shared/utils/conversation/relay";

export type ConversationBlock =
  | { kind: "said" | "note" | "summary" | "fault"; key: string; turn: ConversationTurn }
  | { kind: "you"; key: string; turn: ConversationTurn; text: string; images: string[] }
  | { kind: "channel"; key: string; at: number; by?: string; words: string; hints: NoteHint[] }
  | { kind: "worked"; key: string; worked: WorkedTurn }
  | { kind: "pictures"; key: string; paths: string[]; pages: string[] }
  | { kind: "ran"; key: string; line?: string; printed: string[] }
  | { kind: "asking"; key: string; ask: AskedQuestion }
  | { kind: "tools" | "group"; key: string; turns: ConversationTurn[] }
  | { kind: "shell"; key: string; shown?: ShellShown; run?: ShellRun };

export interface BlocksOf {
  key: string;
  stream: ConversationTurn[];
  detail: ChatDetail;
  open: Partial<Record<string, AskedQuestion>>;
  runs: ShellRun[];
  inBlocks: string[];
  worked?: WorkedTurn[];
  hasOlder?: boolean;
}

type Placed = { startedAt: number; run: ShellRun } | { startedAt: number; id: string; turns: ConversationTurn[] };

// A hook's receipt names the engine, which nobody acts on, so only the Verbose detail shows it.
const ENGINE = /^Hook\(/;

const landingsOf = (stream: ConversationTurn[]): Extract<Placed, { turns: unknown }>[] => {
  const landings: Extract<Placed, { turns: unknown }>[] = [];
  let input: ConversationTurn | undefined;
  let open: Extract<Placed, { turns: unknown }> | undefined;
  for (const turn of stream) {
    if (turn.kind === "shell-input") input = turn;
    const startedAt = turn.kind === "shell-ran" ? turn.shell?.startedAt : undefined;
    if (input && startedAt) {
      open = { startedAt, id: turn.text, turns: [input, turn] };
      landings.push(open);
    }
    if (turn.kind !== "shell-output" || !open) continue;
    open.turns.push(turn);
    open = undefined;
    input = undefined;
  }
  return landings;
};

// A shell draws where it started, since a landing waits out a running turn and Claude Code then appends its rows below that turn's answer.
const placedOf = ({ stream, runs, inBlocks }: Pick<BlocksOf, "stream" | "runs" | "inBlocks">): Placed[] => {
  const landed = new Set(stream.flatMap((turn) => (turn.kind === "shell-ran" ? [turn.text] : [])));
  const isDrawnInItsBlock = ({ id, state }: ShellRun): boolean => state === "waiting" && inBlocks.includes(id);
  const unlanded = runs.filter((run) => !landed.has(run.id) && !isDrawnInItsBlock(run));
  return [...unlanded.map((run) => ({ startedAt: run.startedAt, run })), ...landingsOf(stream)].toSorted(
    (one, other) => one.startedAt - other.startedAt,
  );
};

const openShell = (out: ConversationBlock[]): ShellShown | undefined => {
  const block = out.findLast((one) => one.kind === "shell" && !!one.shown && !one.shown.output);
  return block?.kind === "shell" ? block.shown : undefined;
};

export interface ConversationBlocksShellOptions {
  out: ConversationBlock[];
  turn: ConversationTurn;
  id: string;
}

const shellOf = ({ out, turn, id }: ConversationBlocksShellOptions): void => {
  if (turn.kind === "shell-input") {
    out.push({ kind: "shell", key: id, shown: { command: turn.text } });
    return;
  }
  const open = openShell(out);
  if (turn.kind === "shell-ran") {
    if (open) Object.assign(open, { id: turn.text, ms: turn.shell?.ms, isQuiet: !!turn.shell?.isQuiet });
    return;
  }
  const { stderr = "", exit, saved } = turn.shell ?? {};
  const output = { stdout: turn.text, stderr, exit, saved };
  if (open) open.output = output;
  else out.push({ kind: "shell", key: id, shown: { output } });
};

const place = (out: ConversationBlock[], one: Placed): void => {
  if ("run" in one) {
    out.push({ kind: "shell", key: one.run.id, run: one.run });
    return;
  }
  for (const turn of one.turns) shellOf({ out, turn, id: `ran-${one.id}` });
};

const workedBlock = (one: WorkedTurn): ConversationBlock => ({ kind: "worked", key: `worked-${one.at}`, worked: one });

const spokenOf = (turn: ConversationTurn, key: string): ConversationBlock =>
  turn.role === "system" ? { kind: "note", key, turn } : { kind: "said", key, turn };

// While a page before is unloaded, a Worked row or shell run older than the first loaded turn waits for its own page, so it goes in above with that page instead of under it.
// A row's key is its time and its place among turns of that time, so an older page going in keeps every row's key and element.
const of = ({ key, stream, detail, open, runs, inBlocks, worked = [], hasOlder }: BlocksOf): ConversationBlock[] => {
  const out: ConversationBlock[] = [];
  const from = (hasOlder && stream[0]?.at) || 0;
  const placed = placedOf({ stream, runs, inBlocks }).filter((one) => "turns" in one || one.startedAt >= from);
  const moved = new Set(placed.flatMap((one) => ("turns" in one ? one.turns : [])));
  const untold = worked.filter((one) => one.until >= from);
  let between: [ConversationTurn, string][] = [];
  const endGroup = (): void => {
    const [first] = between;
    if (first && between.some(([turn]) => turn.kind === "acting")) {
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
    if (moved.has(turn) || (detail === "answers" && isRun(turn))) continue;
    if (detail !== "verbose" && turn.kind === "note" && ENGINE.test(turn.text)) continue;
    const id = `${turn.at}-${nth}`;
    while (placed[0] && placed[0].startedAt < turn.at) {
      const one = placed.shift();
      endGroup();
      if (one) place(out, one);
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
    if (turn.kind === "shell-input" || turn.kind === "shell-ran" || turn.kind === "shell-output") {
      shellOf({ out, turn, id });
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
      const signed = SignedRelay.parse(turn.text);
      const { words, hints } = ChannelNote.parse(signed?.words ?? turn.text);
      const { text, paths, pages } = AttachedFiles.mediaOf(words);
      out.push({ kind: "channel", key: id, at: turn.at, by: signed?.by, words: text, hints });
      if (paths.length || pages.length) out.push({ kind: "pictures", key: `${id}-pictures`, paths, pages });
    } else if (turn.role === "user") {
      const pasted = PastedImages.sourcesOf(turn.text);
      const attached = AttachedFiles.mediaOf(
        AttachedFiles.without(
          turn.text,
          (turn.picked ?? []).flatMap((one) => one.picture ?? []),
        ),
      );
      if (pasted.length && last?.kind === "you") last.images.push(...pasted);
      if (!pasted.length && attached.text) out.push({ kind: "you", key: id, turn, text: attached.text, images: [] });
      const [paths, pages] = pasted.length ? [pasted, []] : [attached.paths, attached.pages];
      if (paths.length || pages.length) out.push({ kind: "pictures", key: `${id}-pictures`, paths, pages });
    } else if (turn.kind === "summary") out.push({ kind: "summary", key: id, turn });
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
  for (const one of placed) place(out, one);
  return out;
};

export interface FoldOptions {
  blocks: ConversationBlock[];
  isLive: boolean;
}

const WORK = new Set<ConversationBlock["kind"]>(["said", "group", "tools"]);

const turnsOf = (block: ConversationBlock): ConversationTurn[] => {
  if (block.kind === "group" || block.kind === "tools") return block.turns;
  return block.kind === "said" ? [block.turn] : [];
};

const folded = (blocks: ConversationBlock[]): ConversationBlock[] => {
  const [first] = blocks;
  const turns = blocks.flatMap(turnsOf);
  if (!first || !turns.some((turn) => turn.kind === "acting")) return blocks;
  return [{ kind: "group", key: `fold-${first.key}`, turns }];
};

// A turn reads as its last answer, so what came before it folds into one row, and a live turn keeps its newest work open.
const foldRun = (run: ConversationBlock[], isLive: boolean): ConversationBlock[] => {
  const end = run.findLastIndex((block) => block.kind === "said");
  const answer = run[end];
  if (!answer) return run;
  const before = run.slice(0, end);
  const after = run.slice(end + 1);
  return isLive ? [...folded(before), answer, ...after] : [...folded([...before, ...after]), answer];
};

const fold = ({ blocks, isLive }: FoldOptions): ConversationBlock[] => {
  const out: ConversationBlock[] = [];
  let run: ConversationBlock[] = [];
  for (const block of blocks) {
    if (WORK.has(block.kind)) {
      run.push(block);
      continue;
    }
    out.push(...foldRun(run, false), block);
    run = [];
  }
  out.push(...foldRun(run, isLive));
  return out;
};

const endsOf = (blocks: ConversationBlock[]): Map<string, ShellShown> => {
  const ends = new Map<string, ShellShown>();
  for (const block of blocks) {
    if (block.kind === "shell" && block.shown?.command && block.shown.output)
      ends.set(block.shown.command, block.shown);
  }
  return ends;
};

export const ConversationBlocks = { endsOf, fold, of };
