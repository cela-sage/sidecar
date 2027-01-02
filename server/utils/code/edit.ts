import { dirname, join } from "node:path";
import { uniqBy } from "es-toolkit";
import { SidecarConfig } from "../../../lib/config.ts";
import { configRoot } from "../../../lib/sidecar/paths.ts";
import type { CodeEditAsk, CodeEditLine, CodeEditTry } from "../../../shared/types/code.ts";
import type { JsonLinesRun } from "../json-lines.ts";
import { Agent } from "../model/agent.ts";
import { AboveRules } from "../rule/above.ts";
import { RuleImports, type RuleSource } from "../rule/imports.ts";

const RULES_CHARS = 60_000;
const TIMEOUT_MS = 120_000;
const OPEN = "<lines>";
const CLOSE = "</lines>";

const systemOf = (): string =>
  `${SidecarConfig.user()} has a file open in an editor, picked some of its lines and says what to change in them. What you write shows up in the editor line by line, where the picked lines stand, and it goes in the file once it is kept.

Write the lines that take the place of the picked ones between ${OPEN} and ${CLOSE}, each tag on a line of its own. They are code as it stands in the file, whole and with the same indentation, with no code fence and no line numbers. A picked line that stays as it was is written again, and picked lines that only go away leave nothing between the tags.

Change what was asked and nothing beside it, in the way the rest of the file is written. Only the picked lines can change, so where something else in the file has to follow, such as an import, say which in one short sentence after ${CLOSE}. Write nothing else after it, and nothing before ${OPEN}.

When they ask a question, or what they ask can't be done in these lines, answer in one or two plain sentences and leave the tags out.`;

const rulesFor = ({ path, tree }: CodeEditAsk): RuleSource[] => {
  const own = RuleImports.read(join(configRoot(), "CLAUDE.md"));
  const found = [...(own ? [own] : []), ...AboveRules.files([dirname(join(tree, path))])];
  let room = RULES_CHARS;
  return uniqBy(found.toReversed(), ({ text }) => text)
    .filter(({ text }) => (room -= text.length) > 0)
    .toReversed();
};

const fileOf = ({ from, path, text, to }: CodeEditAsk): string => {
  const rows = text.split("\n");
  const picked = ["<picked>", ...rows.slice(from - 1, to), "</picked>"];
  return [`<file path="${path}">`, ...rows.slice(0, from - 1), ...picked, ...rows.slice(to), "</file>"].join("\n");
};

const triedOf = ({ rows, words }: CodeEditTry): string =>
  [`They asked: ${words}`, "You wrote:", OPEN, ...rows, CLOSE].join("\n");

const promptOf = (asked: CodeEditAsk): string =>
  [
    ...rulesFor(asked).map(({ path, text }) => `<claude-md path="${path}">\n${text}\n</claude-md>`),
    fileOf(asked),
    ...asked.tried.map(triedOf),
    `They ${asked.tried.length ? "now " : ""}ask: ${asked.words}`,
  ].join("\n\n");

interface Reading {
  isChanged: () => boolean;
  land: (line: string) => void;
}

/** Splits what Claude writes into the new lines, between the tags, and what it says to the user around them. */
const reading = (onLine: (line: CodeEditLine) => void): Reading => {
  let isInside = false;
  let isChanged = false;
  const say = (text: string): void => {
    if (text.trim()) onLine({ kind: "said", text: text.trim() });
  };
  const land = (line: string): void => {
    const tag = isInside ? CLOSE : OPEN;
    const at = line.indexOf(tag);
    const text = at < 0 ? line : line.slice(0, at);
    if (!isInside) say(text);
    else if (at < 0 || text.trim()) onLine({ kind: "row", text });
    if (at < 0) return;
    isInside = !isInside;
    isChanged = true;
    const rest = line.slice(at + tag.length);
    if (rest.trim()) land(rest);
  };
  return { isChanged: () => isChanged, land };
};

const write = async (asked: CodeEditAsk, { onLine, signal }: JsonLinesRun<CodeEditLine>): Promise<void> => {
  const { isChanged, land } = reading(onLine);
  await Agent.sonnetRows({
    effort: "low",
    onLine: land,
    prompt: promptOf(asked),
    signal,
    system: systemOf(),
    timeoutMs: TIMEOUT_MS,
  });
  onLine({ kind: "done", isChanged: isChanged() });
};

export const CodeEdit = { write };
