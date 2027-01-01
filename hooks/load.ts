import type { EngineInterface, InstructionFile } from "claude-code";

import { Json } from "../lib/json";
import type { SeatLoad } from "../shared/types/usage";
import { clipWords } from "../shared/utils/text";
import type { On } from "./ask";
import { tellBroken } from "./broken";

const SKILL = /^- ([\w.:/-]+(?: \([^)\n]*\))?): (.*)$/;
const CUT_SHORT =
  "What each one says of itself is cut short here. Before you start or hand out work that one of them may fit, load it to read the rest.";

let load: SeatLoad = {};

const isWord = (value: unknown): value is string => typeof value === "string";

const numberOf = (value: unknown): number | undefined => (typeof value === "number" ? value : undefined);

/** What a seat goes without is the server's to say. Claude Code keeps what a conversation has until it is compacted. */
export async function learnLoad($: EngineInterface, api: string): Promise<void> {
  const id = await $.session.id();
  const reply = await $.http.fetch(`${api}/api/sessions/${id.slice(0, 8)}/load`);
  const said = Json.recordOf(reply.text);
  if (!reply.ok || !said) return;
  load = {
    hides: Array.isArray(said.hides) ? said.hides.filter(isWord) : [],
    skillChars: numberOf(said.skillChars),
    fileChars: numberOf(said.fileChars),
  };
  await $.ui.invalidate("tool.offer");
}

const headingsOf = (text: string): string[] => text.split("\n").filter((line) => line.startsWith("## "));

const pointerOf = ({ path, content }: InstructionFile): string =>
  [
    `This file has ${content.length} characters, so only its headings are here. Read ${path} before you judge, plan or hand out work that one of them covers.`,
    ...headingsOf(content).map((line) => `- ${line.slice(3)}`),
  ].join("\n");

// The user's own files and their organization's always come whole.
const isLong = ({ kind, content }: InstructionFile): boolean =>
  !!load.fileChars && (kind === "project" || kind === "local") && content.length > load.fileChars;

const shortOf = (text: string, chars: number): string => {
  const lines = text.split("\n");
  const first = lines.findIndex((line) => SKILL.test(line));
  if (first < 0) return text;
  const skills = lines.flatMap((line) => {
    const [, name, does = ""] = SKILL.exec(line) ?? [];
    return name ? [`- ${name}: ${clipWords(does, chars)}`] : [];
  });
  return [...lines.slice(0, first), CUT_SHORT, "", ...skills].join("\n");
};

export const registerLoad = (on: On, api: string): void => {
  on("tool.offer", { for: "list" }, ($, e, next) =>
    !e.agentId && load.hides?.includes(e.tool) ? { isOffered: false } : next(e),
  ).catch(($, _e, next) => tellBroken($, { api, hook: "tool.offer", next }));

  on("prompt.context", async ($, e, next) => {
    const said = await next(e);
    const files = said.instructionFiles ?? e.instructionFiles;
    if (!files?.some(isLong)) return said;
    return {
      ...said,
      instructionFiles: files.map((file) => (isLong(file) ? { ...file, content: pointerOf(file) } : file)),
    };
  }).catch(($, _e, next) => tellBroken($, { api, hook: "prompt.context", next }));

  on("prompt.attachment", { type: "skill_listing" }, ($, e, next) =>
    load.skillChars && !e.agentId ? next({ ...e, text: shortOf(e.text, load.skillChars) }) : next(e),
  ).catch(($, _e, next) => tellBroken($, { api, hook: "prompt.attachment", next }));
};
