import { join } from "node:path";
import { readTextSafe } from "../../../lib/files.ts";
import { SidecarConfig } from "../../../lib/sidecar/config.ts";
import { Refusal } from "../../../lib/sidecar/refusal.ts";
import { RuleStore } from "../../../lib/sidecar/rules.ts";
import type { Project } from "../../../shared/types/task.ts";
import * as Events from "../../db/events.ts";
import { Agent } from "../models/agent.ts";

export interface DraftAsk {
  project: Project;
  isReplacing?: boolean;
}

const FILE_CHARS = 30_000;
const TIMEOUT_MS = 120_000;

const SYSTEM = (user: string): string =>
  `You draft the project rule for a project of ${user}, the standing instructions every AI agent working on that project loads whichever folder it works in. You get the CLAUDE.md file of each of the project's folders, each under its folder's path. Answer with the rule as Markdown and nothing else, no preamble and no code fence, in at most ${RuleStore.MAX_CHARS - 1500} characters. Keep what every agent on the project needs: what the project is, its vocabulary, its decisions and its standing rules. Leave out what only one folder needs, since each repo's own CLAUDE.md still loads, and leave out any header that describes the file itself. Use only what the files say and never invent a rule.`;

const sourceOf = (folder: string): string[] => {
  const text = readTextSafe(join(folder, "CLAUDE.md"));
  return text ? [`# ${folder}/CLAUDE.md\n\n${text.slice(0, FILE_CHARS)}`] : [];
};

const fitted = (reply: string): string => {
  const text = reply.trim();
  if (text.length <= RuleStore.MAX_CHARS) return text;
  const kept = text.slice(0, RuleStore.MAX_CHARS);
  return kept.slice(0, kept.lastIndexOf("\n\n")).trimEnd();
};

const of = async (folders: string[]): Promise<string | undefined> => {
  const sources = folders.flatMap(sourceOf);
  if (!sources.length) return undefined;
  const reply = await Agent.haiku({
    effort: "medium",
    prompt: sources.join("\n\n"),
    system: SYSTEM(SidecarConfig.user()),
    timeoutMs: TIMEOUT_MS,
  });
  return fitted(reply);
};

const isReplaceable = (project: string): boolean => {
  const address = { project };
  return RuleStore.read(address).isDraft || RuleStore.isBlank(address);
};

const land = async ({ project: { key, folders }, isReplacing }: DraftAsk): Promise<void> => {
  const text = await of(folders);
  if (!text || (!isReplacing && !isReplaceable(key))) return;
  RuleStore.write({ address: { project: key }, text, isDraft: true });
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

export const RuleDraft = { isDrafting, of, start };
