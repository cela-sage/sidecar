import type { ConversationTurn } from "~/utils/conversation/turn/parse";
import { AgentMessages } from "../../../../shared/utils/conversation/message/call.ts";
import { Plain } from "../../../../shared/utils/plain.ts";
import { basename, capital, cutAtWord } from "../../text/label.ts";
import { ToolName } from "../tool/name.ts";

interface ActivityOf {
  /** The step an agent's own plan is on, in the words it gave that step. */
  planned?: string;
  turns: ConversationTurn[];
}

const WRITING = "Writing to you";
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
  "add analyse analyze append apply archive ask assemble attach bring browse build bump calculate capture check choose clean clear clone collect combine commit compare compile compute condense configure confirm connect convert copy count create curl cut debug decide decode define delete deploy describe detect determine diff disable discover download draw enable encode ensure enumerate estimate evaluate examine execute expand explore export extract fetch figure filter find finish fix flag format gather generate get give go grep identify import inspect insert install introduce investigate join keep kill launch learn lint list load locate look make measure merge migrate modify move navigate normalise normalize open organise organize parse patch pick poll post prepare print probe produce prove publish pull push put query read rebase rebuild recreate redo reduce refresh regenerate register reinstall reload remove rename render reopen replace replay reply reproduce rerun reset resolve restart restore resume retrieve retry revert rewrite run sample save scan search seed see select send set show simplify sort split start stop submit summarise summarize swap switch sync take tell test tidy trace transform translate trim try turn typecheck unpack unzip update upload use validate verify visit wait warm watch wrap write".split(
    " ",
  ),
);
// These are as often the name of a thing, so one is an order only with something it is given to do.
const EITHER = new Set(
  "group index label log map mark name note number order outline pin plan process profile record report review score tag time".split(
    " ",
  ),
);
const GIVEN = /^\s+(?:a|all|an|any|both|each|every|its|that|the|their|these|this|those|what|which|who)\b/iu;
const DOUBLED = /^(?:[^aeiou]*[aeiou][bdglmnprt]|begin|commit|debug|format|rerun|reset|submit|unzip)$/u;

const going = (verb: string): string => {
  const one = verb.toLowerCase();
  if (one.endsWith("e") && !/(?:ee|oe|ye|be)$/u.test(one)) return `${one.slice(0, -1)}ing`;
  return DOUBLED.test(one) ? `${one}${one.slice(-1)}ing` : `${one}ing`;
};

const isOrder = (word: string, after: string): boolean =>
  ORDERS.has(word.toLowerCase()) || (EITHER.has(word.toLowerCase()) && GIVEN.test(after));

/** An order as something under way, with every step it joins on: "run it and check" is "running it and checking". */
const underWay = (verb: string, after: string): string =>
  going(verb) +
  after.replace(/\b(and|then) ([a-z]+)\b(?=(.*))/gisu, (whole, join: string, next: string, rest: string) =>
    isOrder(next, rest) ? `${join} ${going(next)}` : whole,
  );

const asLine = (words: string): string => {
  return cutAtWord(capital(words.replace(/[\s.:;,…]+$/u, "").trim()), LINE_MAX);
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

/** What a script was started to do, said as something under way. */
const ofOrder = (words: string): string => {
  const [, verb = "", after = ""] = /^([a-z]+)\b(.*)$/isu.exec(words) ?? [];
  return asLine(isOrder(verb, after) ? underWay(verb, after) : words);
};

/** What a command does as its caller put it, or nothing where only the command itself is there. */
const ofCommand = ({ arg, call }: ConversationTurn): string | undefined =>
  call?.kind !== "run" || !arg || call.command.trim().startsWith(arg) ? undefined : ofOrder(arg);

const ofCall = ({ arg = "", call, tool = "" }: ConversationTurn): string | undefined => {
  if (tool === AgentMessages.TOOL) return WRITING;
  if (call?.kind === "run") return "Running a command";
  const phrase = PHRASES[tool];
  if (phrase) return asLine(phrase(arg));
  const called = ToolName.of(tool);
  return called && asLine(`${called.doing} ${called.what || arg}`);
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

export const Activity = { WRITING, lineOf, ofOrder };
