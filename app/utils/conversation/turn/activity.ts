import type { ConversationTurn } from "~/utils/conversation/turn/parse";
import { AgentMessages } from "../../../../shared/utils/conversation/message/call.ts";
import { Plain } from "../../../../shared/utils/plain.ts";
import { basename, cutAtWord } from "../../text/label.ts";
import { ToolRows } from "../tool/rows.ts";

interface ActivityOf {
  /** The step an agent's own plan is on, in the words it gave that step. */
  planned?: string;
  turns: ConversationTurn[];
}

const LINE_MAX = 72;
// Past this many calls a remark describes work that is over.
const REMARK_CALLS = 5;
const LOOKS = /^(?:Checking|Finding|Going|Listing|Looking|Reading|Searching|Seeing|Tracing)\b/u;
const CHANGES = new Set(["Edit", "NotebookEdit", "Write"]);

const sentences = new Intl.Segmenter("en", { granularity: "sentence" });

const OPENER = String.raw`(?:(?:ok(?:ay)?|alright|great|good|perfect|right|so|and|now|next|first|then|finally)[,:]?\s+)*`;
const FILLER = String.raw`(?:(?:now|next|first|then|also|just|quickly|go and)\s+)*`;
const PLAN = new RegExp(
  `^${OPENER}(?:let me|let['’]s|i['’]ll|i will|i['’]m going to|i am going to|i need to|time to)\\s+${FILLER}([a-z]+)\\b(.*)$`,
  "isu",
);
const UNDERWAY = new RegExp(`^${OPENER}(?:i['’]m\\s+|i am\\s+)?(?:still\\s+)?([a-z]{2,}ing)\\b(.*)$`, "isu");
const NOT_VERBS = new Set(["anything", "during", "everything", "interesting", "missing", "nothing", "something"]);

// Only these open a command's description as an order, so "Final check of the build" is left as it was written.
const ORDERS = new Set(
  "add apply ask build bump check clean clear clone commit compare compile compute confirm convert copy count create delete deploy diff download draw extract fetch find fix format generate get inspect install kill launch lint list load look make measure merge move open patch post print publish pull push read rebase rebuild regenerate remove rename render reply restart run save search seed send set show start stop sync take test trace tell typecheck update upload verify wait watch write".split(
    " ",
  ),
);
const DOUBLED = /^(?:[^aeiou]*[aeiou][bdglmnprt]|commit|submit|begin)$/u;

const going = (verb: string): string => {
  const one = verb.toLowerCase();
  if (one.endsWith("e") && !/(?:ee|oe|ye|be)$/u.test(one)) return `${one.slice(0, -1)}ing`;
  return DOUBLED.test(one) ? `${one}${one.slice(-1)}ing` : `${one}ing`;
};

const isOrder = (word: string): boolean => ORDERS.has(word.toLowerCase());

/** An order as something under way, with every step it joins on: "run it and check" is "running it and checking". */
const underWay = (verb: string, after: string): string =>
  going(verb) +
  after.replace(/\b(and|then) ([a-z]+)\b/giu, (whole, join: string, next: string) =>
    isOrder(next) ? `${join} ${going(next)}` : whole,
  );

const asLine = (words: string): string => {
  const line = words.replace(/[\s.:;,…]+$/u, "").trim();
  return cutAtWord(`${line.charAt(0).toUpperCase()}${line.slice(1)}`, LINE_MAX);
};

const doingIn = (sentence: string): string | undefined => {
  const [, verb, after = ""] = PLAN.exec(sentence) ?? [];
  if (verb) return asLine(underWay(verb, after));
  const [, underway, rest = ""] = UNDERWAY.exec(sentence) ?? [];
  return underway && !NOT_VERBS.has(underway.toLowerCase()) ? asLine(`${underway}${rest}`) : undefined;
};

/** What a remark says is being done, or nothing where it only says how something went. */
const ofRemark = ({ isWriting, text }: ConversationTurn): string | undefined => {
  const said = [...sentences.segment(Plain.of(text))].map(({ segment }) => segment.trim()).filter(Boolean);
  const whole = isWriting ? said.filter((one) => /[.!?:]$/u.test(one)) : said;
  return whole.map(doingIn).findLast(Boolean);
};

const hostOf = (url: string): string => (URL.canParse(url) ? new URL(url).hostname.replace(/^www\./u, "") : url);

const PHRASES: Partial<Record<string, (arg: string) => string>> = {
  Agent: (arg) => (arg ? `Handing off “${arg}”` : "Handing part of it off"),
  AskUserQuestion: () => "Asking you",
  Edit: (arg) => `Editing ${basename(arg)}`,
  Glob: () => "Looking through the files",
  Grep: (arg) => `Searching the files for “${arg}”`,
  NotebookEdit: (arg) => `Editing ${basename(arg)}`,
  Read: (arg) => `Reading ${basename(arg)}`,
  Skill: (arg) => `Reading up on ${arg}`,
  Task: (arg) => (arg ? `Handing off “${arg}”` : "Handing part of it off"),
  ToolSearch: () => "Looking for the right tool",
  WebFetch: (arg) => `Reading ${hostOf(arg)}`,
  WebSearch: (arg) => `Searching the web for “${arg}”`,
  Write: (arg) => `Writing ${basename(arg)}`,
};

/** What a command does as its caller put it, or nothing where only the command itself is there. */
const ofCommand = ({ arg, call }: ConversationTurn): string | undefined => {
  if (call?.kind !== "run" || !arg || call.command.trim().startsWith(arg)) return undefined;
  const [, verb = "", after = ""] = /^([a-z]+)\b(.*)$/isu.exec(arg) ?? [];
  return asLine(isOrder(verb) ? underWay(verb, after) : arg);
};

const ofCall = ({ arg = "", call, tool = "" }: ConversationTurn): string | undefined => {
  if (tool === AgentMessages.TOOL) return "Writing to you";
  if (call?.kind === "run") return "Running a command";
  const phrase = PHRASES[tool];
  if (phrase) return asLine(phrase(arg));
  return tool.startsWith("mcp__") ? asLine(ToolRows.wordsOf(tool).replace(/^Used /u, "Using ")) : undefined;
};

/** What an agent is doing now in one line, its own words before any Sidecar has for the call. */
const lineOf = ({ planned, turns }: ActivityOf): string | undefined => {
  const calls = turns.filter(({ kind }) => kind === "acting");
  const newest = calls.at(-1);
  const newestAt = turns.findLastIndex(({ kind }) => kind === "acting");
  if (newest?.isWriting && newest.tool === AgentMessages.TOOL) return ofCall(newest);
  const changing = newest && CHANGES.has(newest.tool ?? "") ? ofCall(newest) : undefined;
  const from = calls.at(-REMARK_CALLS);
  const recent = from ? turns.slice(turns.indexOf(from)) : turns;
  for (const turn of recent.toReversed()) {
    const said = turn.kind === "narration" ? ofRemark(turn) : turn === newest && ofCommand(turn);
    if (said) return changing && LOOKS.test(said) && turns.indexOf(turn) < newestAt ? changing : said;
  }
  return planned ?? calls.map(ofCall).findLast(Boolean);
};

export const Activity = { lineOf };
