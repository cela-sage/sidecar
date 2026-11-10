import { join } from "node:path";
import { readTextSafe } from "../../../lib/files.ts";
import { SidecarConfig } from "../../../lib/sidecar/config.ts";
import { Refusal } from "../../../lib/sidecar/refusal.ts";
import { RuleStore } from "../../../lib/sidecar/rules.ts";
import type { RuleReceipt } from "../../../shared/types/project-proposal.ts";
import type { Project } from "../../../shared/types/task.ts";
import * as Events from "../../db/events.ts";
import { Agent } from "../models/agent.ts";
import { SCOPE_STANDARD } from "./scope-standard.ts";
import { LevelSeats } from "./seats.ts";

export interface DraftAsk {
  project: Project;
  isReplacing?: boolean;
}

export interface DraftedRule {
  text: string;
  receipts: RuleReceipt[];
}

const FILE_CHARS = 30_000;
const TIMEOUT_MS = 15 * 60_000;
const MARK = /\s*⟦([^⟧]+):(\d+)⟧\s*$/;

const SYSTEM = (user: string): string =>
  `You draft the project rule for a project of ${user}, the standing document every AI agent working on that project loads whichever folder it works in. You get the CLAUDE.md file of each of the project's folders, each under its path with its lines numbered. Answer with the document and nothing else, no preamble and no code fence, in at most ${RuleStore.MAX_CHARS - 1500} characters.

${SCOPE_STANDARD}

End every line of your answer that draws on a file with one ⟦<that file's path>:<the line number it came from>⟧, at the very end of the line and nowhere else. A line that is only a heading or blank carries no mark.`;

const sourceOf = (folder: string): string[] => {
  const path = join(folder, "CLAUDE.md");
  const text = readTextSafe(path);
  if (!text) return [];
  const numbered = text
    .slice(0, FILE_CHARS)
    .split("\n")
    .map((line, at) => `${at + 1}| ${line}`)
    .join("\n");
  return [`# ${path}\n\n${numbered}`];
};

const parsed = (reply: string): DraftedRule => {
  const receipts: RuleReceipt[] = [];
  const lines = reply
    .trim()
    .split("\n")
    .map((line, at) => {
      const hit = MARK.exec(line);
      if (hit?.[1] && hit[2]) receipts.push({ at, path: hit[1], line: Number(hit[2]) });
      return hit ? line.replace(MARK, "") : line;
    });
  return { text: lines.join("\n"), receipts };
};

const fitted = ({ text, receipts }: DraftedRule): DraftedRule => {
  if (text.length <= RuleStore.MAX_CHARS) return { text, receipts };
  const kept = text.slice(0, RuleStore.MAX_CHARS);
  const fit = kept.slice(0, kept.lastIndexOf("\n\n")).trimEnd();
  const lines = fit.split("\n").length;
  return { text: fit, receipts: receipts.filter((one) => one.at < lines) };
};

const of = async ({ key, folders }: Project): Promise<DraftedRule | undefined> => {
  const sources = folders.flatMap(sourceOf);
  if (!sources.length) return undefined;
  const reply = await Agent.opus({
    effort: "xhigh",
    prompt: [...sources, ...LevelSeats.sectionOf({ project: key })].join("\n\n"),
    system: SYSTEM(SidecarConfig.user()),
    timeoutMs: TIMEOUT_MS,
  });
  return fitted(parsed(reply));
};

const isReplaceable = (project: string): boolean => {
  const address = { project };
  return RuleStore.read(address).isDraft || RuleStore.isBlank(address);
};

const land = async ({ project, isReplacing }: DraftAsk): Promise<void> => {
  const { key } = project;
  const drafted = await of(project);
  if (!drafted || (!isReplacing && !isReplaceable(key))) return;
  RuleStore.write({ address: { project: key }, text: drafted.text, isDraft: true });
};

const running = new Map<string, Promise<void>>();

const finish = (key: string): void => {
  running.delete(key);
  Events.publish({ topic: "rule.changed", key: "", data: { project: key } });
};

const start = ({ project, isReplacing = false }: DraftAsk): Promise<void> => {
  const { key, name } = project;
  if (!isReplacing && !isReplaceable(key))
    throw new Refusal(`the rule of ${name} was saved, so a draft would take it away from its agents`, 2);
  const failed = (error: unknown): void => console.error(`[rule] draft of ${key}`, error);
  const pending =
    running.get(key) ??
    land({ project, isReplacing })
      .catch(failed)
      .then(() => finish(key))
      .catch(failed);
  running.set(key, pending);
  return pending;
};

const isDrafting = (key: string): boolean => running.has(key);

export const RuleDraft = { fitted, isDrafting, of, parsed, sourceOf, start };
