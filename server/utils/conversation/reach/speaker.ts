import { stripVTControlCharacters } from "node:util";
import type { PickedElement } from "../../../../shared/types/conversation/tool.ts";
import { BlockedWords } from "../../../../shared/utils/permission.ts";
import { ShellRow, type ShellPiece } from "../../../../shared/utils/shell.ts";
import { SlashCommand } from "../../../../shared/utils/command.ts";
import { Json } from "../../../../lib/json.ts";
import { STOP_BLOCKED } from "../../../../shared/utils/conversation/closing.ts";
import { Reminder } from "../../../../shared/utils/conversation/reminder.ts";
import { filled } from "../../../../shared/utils/filled.ts";

export interface SystemNote {
  label: string;
  isJob?: true;
}

// The queue records no origin, so the harness's own tag is the only thing telling system from typed.
const TAGS: [RegExp, (hit: RegExpMatchArray) => string][] = [
  [/<user-prompt-submit-hook>/, () => "Hook(UserPromptSubmit)"],
  [/^Stop hook feedback:/, () => STOP_BLOCKED],
  [/<persisted-output>/, () => "Output persisted"],
];

const JOB = /<task-notification>/;
const JOB_SUMMARY = /<summary>([\s\S]*?)<\/summary>/;
const JOB_EXIT = /\s*\(exit code 0\)/;

// A skill writes its message tag before its name tag, so the two are read apart.
const COMMAND_NAME = /<command-name>\s*\/?([^<\s]+)\s*<\/command-name>/;
const COMMAND_ARGS = /<command-args>([\s\S]*?)<\/command-args>/;
const PRINTED = /<local-command-std(?:out|err)>([\s\S]*?)<\/local-command-std(?:out|err)>/;

// Anywhere, not just at the start: an interruption sits between the withdrawn ask and the next one.
const INTERRUPT = /\[Request interrupted[^\]]*\]/g;

const CAVEAT = /<local-command-caveat>[\s\S]*?<\/local-command-caveat>/g;

// A report or a picked element can quote any tag, so only a row that opens with one is read as one.
const HAND_BACK =
  /^(?:Another Claude session sent a message:\n)?<agent-message from="[^"]*">\n([\s\S]*?)\n<\/agent-message>/;
const FRAME = /^[\s\S]*?\[Subagent hand-back\][^\n]*\n/;
const PEER =
  /^Another Claude session sent a message:\n([\s\S]*?)(?:\n\nThis came from another Claude session[\s\S]*)?$/;
const PICKED = /^<launch-selected-element>([\s\S]*?)<\/launch-selected-element>\s*/;
const ELEMENT = /<element tag="([^"]+)"([^>]*)>([\s\S]*?)<\/element>/g;
const ELEMENT_LABEL = /\blabel="([^"]*)"/;
const ELEMENT_TEXT = /<text>([\s\S]*?)<\/text>/;
const ELEMENT_PATH = /<(?:path|selector)>([\s\S]*?)<\/(?:path|selector)>/;
const ELEMENT_PICTURE = /<picture>([\s\S]*?)<\/picture>/;

const jobOf = (body: string): SystemNote | undefined => {
  if (!JOB.test(body)) return undefined;
  const summary = JOB_SUMMARY.exec(body)?.[1]?.replace(JOB_EXIT, "").trim();
  return { label: summary || "A job in the background ended", isJob: true };
};

const noteOf = (text: string): SystemNote | undefined => {
  const body = text.trim();
  const job = jobOf(body);
  if (job) return job;
  for (const [pattern, label] of TAGS) {
    const hit = body.match(pattern);
    if (hit) return { label: label(hit) };
  }
  return Reminder.strip(body) ? undefined : { label: "System reminder" };
};

export type Piece =
  | { kind: "note"; label: string; out?: string; isJob?: true }
  | { kind: "said"; text: string; picked?: PickedElement[] }
  | { kind: "allowed"; command: string }
  | { kind: "command"; line: string }
  | { kind: "printed"; text: string }
  | { kind: "shell"; row: ShellPiece };

const COMPACTED_HINT = /^Compacted \(.+ to see full summary\)$/;
const HOOK_RECEIPT = /^(\w+) \[.*\] (completed successfully|failed)(?:: (.*))?$/;

const printedOf = (text: string): Piece[] => {
  const out: Piece[] = [];
  let block: string[] = [];
  let isForClaude = false;
  const flush = (): void => {
    const kept = block.join("\n").trim();
    if (kept && !isForClaude) out.push({ kind: "printed", text: kept });
    block = [];
  };
  for (const line of text.split("\n")) {
    if (COMPACTED_HINT.test(line)) continue;
    const hook = HOOK_RECEIPT.exec(line);
    if (!hook) {
      block.push(line);
      continue;
    }
    flush();
    const [, event, outcome, output = ""] = hook;
    isForClaude = event === "PreCompact" && outcome !== "failed";
    out.push({ kind: "note", label: `Hook(${event})${outcome === "failed" ? " failed" : ""}` });
    if (output !== "{}") block.push(output);
  }
  flush();
  return out;
};

const ranOf = (body: string): Piece[] | undefined => {
  const name = COMMAND_NAME.exec(body)?.[1];
  const typed = name ? { name, args: COMMAND_ARGS.exec(body)?.[1] ?? "" } : SlashCommand.parse(body);
  const printed = PRINTED.exec(body);
  if (!typed && !printed) return undefined;
  return [
    ...(typed
      ? [{ kind: "command" as const, line: SlashCommand.line({ name: typed.name, args: typed.args.trim() }) }]
      : []),
    ...printedOf(stripVTControlCharacters(printed?.[1] ?? "")),
  ];
};

const reportOf = (body: string): Piece | undefined => {
  const hit = HAND_BACK.exec(body);
  if (!hit) return undefined;
  const inner = hit[1] ?? "";
  const frame = FRAME.exec(inner);
  const out = (frame ? inner.slice(frame[0].length) : inner).replace(/^ {2}/gm, "").trim();
  return { kind: "note", label: frame ? "Agent report" : "Agent message", ...filled({ out }) };
};

const quoted = (raw?: string): string | undefined => Json.text(Json.of(raw)) ?? Json.text(raw);

const elementsOf = (picked: string): PickedElement[] =>
  [...picked.matchAll(ELEMENT)].map(([, tag = "", attrs = "", inner = ""]) => {
    const text = quoted(ELEMENT_TEXT.exec(inner)?.[1])?.replace(/\s+/g, " ").slice(0, 120);
    const path = quoted(ELEMENT_PATH.exec(inner)?.[1]);
    const label = Json.text(ELEMENT_LABEL.exec(attrs)?.[1])?.replace(/&lt;/g, "<").replace(/&gt;/g, ">");
    const picture = Json.text(ELEMENT_PICTURE.exec(inner)?.[1]);
    return {
      tag,
      ...(label ? { label: label.replace(/&quot;/g, '"').replace(/&amp;/g, "&") } : {}),
      ...filled({ text, path, picture }),
    };
  });

// A withdrawn ask keeps its place ahead of the interruption, and a shell row is read first because its output can quote any other tag.
export const readOut = (text: string): Piece[] => {
  const unreminded = Reminder.read(text);
  if (!unreminded) return [{ kind: "note", label: "System reminder" }];

  const body = unreminded.replace(CAVEAT, "").trim();
  if (!body) return [];

  const shell = ShellRow.parse(body);
  const granted = BlockedWords.commandOf(body);
  if (granted) return [{ kind: "allowed", command: granted }];
  if (shell.length) return shell.map((row) => ({ kind: "shell", row }));

  const report = reportOf(body);
  if (report) return [report];

  const said = PEER.exec(body)?.[1]?.trim() ?? body;
  const [block = "", inside = ""] = PICKED.exec(said) ?? [];
  const picked = elementsOf(inside);
  const words = said.slice(block.length).trim();
  if (!words) return [{ kind: "note", label: "Picked an element on a page" }];

  const ran = ranOf(words);
  if (ran) return ran;

  const note = noteOf(words);
  if (note) return [{ kind: "note", ...note }];

  const out: Piece[] = [];
  let last = 0;
  INTERRUPT.lastIndex = 0;
  for (let hit = INTERRUPT.exec(words); hit; hit = INTERRUPT.exec(words)) {
    const said = words.slice(last, hit.index).trim();
    if (said) out.push({ kind: "said", text: said });
    out.push({ kind: "note", label: "Interrupted" });
    last = hit.index + hit[0].length;
  }
  const rest = words.slice(last).trim();
  if (rest) out.push({ kind: "said", text: rest });
  const first = out.find((piece) => piece.kind === "said");
  if (first?.kind === "said" && picked.length) first.picked = picked;
  return out;
};
