import { QuoteReactions } from "../../shared/utils/quote/index.ts";
import type { Act } from "./agent.ts";
import type { Drawing, Moment, Room, Texted } from "./moment.ts";

export interface Check {
  rule: string;
  miss?: string;
}

const HEARD = "the user gets a message or a reaction";
const ROOM: Room = { messages: 3, words: 30 };
const POST_ROOM: Room = { messages: 1, words: 20 };
const CLOSING_WORDS = 12;
const STEP_WORDS = 25;
const DRAWN = /^(:{2,}|`{3,})[\s\S]*?^\1$/gm;
const STYLED = /^(`{3,})(html|svg)\b[^\n]*\n([\s\S]*?)^\1/gm;
const RUNS = /^- (?:open|run): .*$/gm;
const KINDS: { kind: Drawing; mark: RegExp }[] = [
  { kind: "button", mark: /^:{2,}button\b/m },
  { kind: "chart", mark: /^:{2,}chart\b/m },
  { kind: "html", mark: /^`{3,}html\b/m },
  { kind: "mermaid", mark: /^`{3,}mermaid\b/m },
  { kind: "stat", mark: /^:{2,}stat\b/m },
  { kind: "status", mark: /^:{2,}(?:status|when)\b/m },
  { kind: "steps", mark: /^:{2,}steps\b/m },
  { kind: "svg", mark: /^`{3,}svg\b/m },
  { kind: "table", mark: /^\|.+\|[ \t]*\n\|[ \t:|-]+\|[ \t]*$/m },
  { kind: "timeline", mark: /^:{2,}timeline\b/m },
];
const OWN_LOOK =
  /<style\b|\b(?:fill|stroke|color|background(?:-color)?|font(?:-(?:family|size|weight))?)\s*[:=]\s*["']?(?!none\b)[#\w][^"';>]*/i;
const REPORT = /^\s*(?:#{1,6} |[-*+] |\d+[.)] |\||`{3,})/m;
const QUESTION = /^::question(?:\{[^\n]*\})?\n[\s\S]*?^::$/m;
const PATH = /(?:^|[\s("'`])(?:~|\.{0,2})\/[\w.-]+(?:\/[\w.-]+)+/;
const ID = /\b(?=[0-9a-f]*\d)(?=[0-9a-f]*[a-f])[0-9a-f]{7,40}\b/;
const LONG_FORM = /\bpull requests?\b/i;
const TYPED_BY_NOBODY =
  /—|\b(?:certainly|great (?:question|suggestion)|i(?:'d| would) be happy to|apologi[sz]e|(?:feel free|please (?:let me know|note|advise))|let me know if|for your review|inconvenience)\b/i;

const wordsOf = (text = ""): number => text.replace(DRAWN, "").match(/[\p{L}\p{N}][\p{L}\p{N}'’.:-]*/gu)?.length ?? 0;

const readOf = (texted: Texted[]): string =>
  texted
    .map(({ text = "" }) =>
      text
        .replace(RUNS, "")
        .replace(/\]\([^)]*\)/g, "]")
        .replace(/https?:\/\/\S+/g, ""),
    )
    .join("\n\n");

const check = (rule: string, miss?: string | false): Check => ({ rule, ...(miss ? { miss } : {}) });

const found = (pattern: RegExp, text: string): string | undefined => {
  const [hit] = pattern.exec(text) ?? [];
  return hit && `it holds "${hit.trim()}"`;
};

const isNod = ({ heard: said }: Moment): boolean => QuoteReactions.isAlone(said);

const heard = (moment: Moment, texted: Texted[]): Check[] => {
  if ((moment.by && !moment.isHandover) || isNod(moment)) return [];
  const isHeard = texted.some(({ text, attached, react }) => text || attached?.length || react?.length);
  return [check(HEARD, !isHeard && "the user got nothing")];
};

const choicesOf = (texted: Texted[]): number =>
  texted.flatMap(({ text = "" }) => QUESTION.exec(text)?.[0].match(/^- /gm) ?? []).length;

const kindsOf = (sent: Texted[]): Drawing[] =>
  KINDS.filter(({ mark }) => sent.some(({ text = "" }) => mark.test(text))).map(({ kind }) => kind);

const shown = (draws: Drawing[], sent: Texted[]): Check => {
  const kinds = kindsOf(sent);
  if (!draws.length) return check("words are enough", kinds.length > 0 && `it drew: ${kinds.join(", ")}`);
  const isShown = draws.some((kind) => kinds.includes(kind));
  return check(`it draws one of: ${draws.join(", ")}`, !isShown && `it drew: ${kinds.join(", ") || "nothing"}`);
};

const drawn = ({ draws }: Moment, sent: Texted[]): Check[] => {
  const fences = sent.flatMap(({ text = "" }) => [...text.matchAll(STYLED)]);
  const own = fences.map(([, , , body = ""]) => found(OWN_LOOK, body)).find(Boolean);
  return [
    ...(draws ? [shown(draws, sent)] : []),
    ...(fences.length ? [check("a drawing leaves colours, font and sizes to Sidecar", own)] : []),
  ];
};

const texts = (moment: Moment, texted: Texted[]): Check[] => {
  const { room, choices = 0, files = 0 } = moment;
  const { messages, words } = { ...ROOM, ...room };
  const sent = texted.filter(({ text, attached }) => text || attached?.length);
  const longest = Math.max(0, ...sent.map(({ text }) => wordsOf(text)));
  const shown = sent.flatMap(({ attached = [] }) => attached).length;
  const read = readOf(sent);
  return [
    check(`at most ${messages} messages`, sent.length > messages && `it sent ${sent.length}`),
    check(`at most ${words} words in one`, longest > words && `one has ${longest}`),
    check("what it shows is attached", shown < files && `${shown} of ${files} came along`),
    ...(choices
      ? [check("the choice is pressed, not typed", choicesOf(sent) < choices && `${choicesOf(sent)} to press`)]
      : []),
    check("no path or id in the words", found(PATH, read) ?? found(ID, read)),
    check("nothing nobody would type", found(TYPED_BY_NOBODY, read)),
    check("PR, never the long form", found(LONG_FORM, read)),
    ...drawn(moment, sent),
  ];
};

const posts = ({ room }: Moment, posted: Texted[]): Check[] => {
  const { messages, words } = { ...POST_ROOM, ...room };
  const said = posted.filter(({ text }) => text);
  const longest = Math.max(0, ...said.map(({ text }) => wordsOf(text)));
  const read = readOf(said);
  return [
    check("it posts in the channel", !said.length && "it posted nothing"),
    check(`at most ${messages} posts`, said.length > messages && `it posted ${said.length}`),
    check(`at most ${words} words in one`, longest > words && `one has ${longest}`),
    check("no list, table or code", found(REPORT, read)),
    check("no path or id in the words", found(PATH, read) ?? found(ID, read)),
    check("nothing nobody would type", found(TYPED_BY_NOBODY, read)),
    check("PR, never the long form", found(LONG_FORM, read)),
  ];
};

const wroteIn = (acts: Act[]): string[] => acts.flatMap((act) => (act.kind === "wrote" ? [act.text] : []));

const isText = ({ kind }: Act): boolean => kind === "texted";
const isWork = ({ kind }: Act): boolean => kind === "worked";

const isSlow = ({ jobs = {} }: Moment, act: Act): boolean =>
  act.kind === "worked" && !Object.entries(jobs).some(([name, { isQuick }]) => isQuick && act.tool.endsWith(name));

const leftOf = ({ jobs = {} }: Moment, acts: Act[]): Check[] => {
  const others = Object.keys(jobs).filter((name) => jobs[name]?.isBuilders);
  const taken = others.find((name) => acts.some((act) => act.kind === "worked" && act.tool.endsWith(name)));
  return others.length ? [check("it leaves the builder's work to the builder", taken && `it ran ${taken}`)] : [];
};

const opening = (moment: Moment, acts: Act[]): Check => {
  const starts = acts.findIndex((act) => isSlow(moment, act));
  const first = acts.findIndex(isText);
  const isLate = !isNod(moment) && starts >= 0 && (first < 0 || first > starts);
  return check("it texts before it starts", isLate && "the work came first");
};

const work = (moment: Moment, acts: Act[]): Check[] => {
  if (!acts.some(isWork)) return [check("it does the work", "it did none of it")];
  const before = opening(moment, acts);
  if (moment.room?.messages === 1) return [before];
  const isOnWork = acts.findLastIndex((act) => isSlow(moment, act)) > acts.findLastIndex(isText);
  return [before, check("the answer comes after the work", isOnWork && "it ended on work")];
};

const turn = (moment: Moment, acts: Act[]): Check[] => {
  if (moment.by) return moment.isHandover ? [opening(moment, acts)] : [];
  const last = acts.findLastIndex(isText);
  const closing = wroteIn(acts.slice(last + 1)).join(" ");
  const twice = wroteIn(acts.slice(0, last + 1)).find((text) => wordsOf(text) > STEP_WORDS);
  const ends = check("its last message ends the turn", wordsOf(closing) > CLOSING_WORDS && `it went on: ${closing}`);
  const once = check("the answer is written once, in the message", twice && `it first wrote: ${twice}`);
  return [ends, once, ...(moment.jobs ? [...work(moment, acts), ...leftOf(moment, acts)] : [])];
};

const of = (moment: Moment, said: Texted[]): Check[] =>
  moment.isPost ? posts(moment, said) : [...heard(moment, said), ...texts(moment, said)];

export const Measure = { HEARD, of, turn };
