import { join } from "node:path";
import { readTextSafe } from "../file.ts";
import { RuleStore } from "../rule/store.ts";
import type { BriefPurposeSource } from "../../shared/types/brief.ts";
import type { Project } from "../../shared/types/workstream/state.ts";

export interface Purpose {
  text: string;
  source: BriefPurposeSource;
}

const COMMENTS = /<!--[\s\S]*?-->/g;
const HEADING = /^#\s+/;
const PURPOSE = /^\*\*Purpose:\*\*\s*/;
const RULE_LINE = /^(\*\*(Purpose|Loads|Never put here|Standard):\*\*|#|---|[-*]\s|>|\|)/;
const MAX_CHARS = 480;

const summaryOf = (text: string): string | undefined => {
  const lines = text
    .replace(COMMENTS, "")
    .split("\n")
    .map((line) => line.trim());
  const heading = lines.find((line) => HEADING.test(line))?.replace(HEADING, "");
  const purposeAt = lines.findIndex((line) => PURPOSE.test(line));
  const purpose = purposeAt >= 0 ? lines[purposeAt]?.replace(PURPOSE, "") : undefined;
  const afterAt =
    Math.max(
      purposeAt,
      lines.findIndex((line) => HEADING.test(line)),
    ) + 1;
  const next = lines.slice(afterAt).find((line) => line && !RULE_LINE.test(line));
  const stopAt = lines.findIndex((line, at) => at >= afterAt && /^#{1,6}\s/.test(line));
  const paragraph = next && (stopAt < 0 || lines.indexOf(next) < stopAt) ? next : undefined;
  const said = [heading, purpose, paragraph]
    .filter(Boolean)
    .join(". ")
    .replace(/\*/g, "")
    .replace(/\.{2,}/g, ".");
  if (!said) return undefined;
  return said.length > MAX_CHARS ? `${said.slice(0, MAX_CHARS - 1)}…` : said;
};

const of = ({ key, folder }: Project): Purpose | undefined => {
  const saved = RuleStore.read({ project: key });
  const rule = saved.isDraft ? undefined : summaryOf(saved.text);
  if (rule) return { text: rule, source: "rule" };
  const file = summaryOf(readTextSafe(join(folder, "CLAUDE.md")) ?? "");
  return file ? { text: file, source: "CLAUDE.md" } : undefined;
};

export const ProjectPurpose = { of };
