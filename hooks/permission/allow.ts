import type { EngineInterface, Register, ToolCheckResult } from "claude-code";

import { type ShellCommand, Pipelines } from "../../shared/utils/pipeline.ts";
import { isAgent } from "../agent.ts";
import { tellBroken } from "../broken.ts";

type On = Parameters<Register>[0];

const REASON = "Sidecar's own CLI, which gates its risky verbs itself";

const flagged = (words: string[], names: string[]): boolean =>
  words.some((one) => names.some((name) => one === name || one.startsWith(`${name}=`)));

// Each runs any command or page as the user, speaks as Claude Code, moves a seat, spends on a start or removes Sidecar, so the classifier keeps them.
const HELD: Record<string, (words: string[]) => boolean> = {
  hook: () => true,
  probe: () => true,
  check: () => true,
  uninstall: () => true,
  seat: (words) => flagged(words, ["--team", "--domain", "--ticket"]),
  wait: (words) => flagged(words, ["--run"]),
  relay: (words) => flagged(words, ["--new"]) && flagged(words, ["--cwd", "--model", "--effort"]),
};

const isHeld = ([verb = "", ...words]: string[]): boolean => HELD[verb]?.(words) ?? false;

const isFeed = ([name, ...args]: string[]): boolean => name === "cat" || (name === "printf" && !args.includes("-v"));

const isTrim = ([name = "", ...args]: string[]): boolean =>
  (name === "head" || name === "tail") && args.every((one) => /^(-[a-z]+\d*|[-+]?\d+)$/i.test(one));

const isLoneCd = (pipeline: ShellCommand[]): boolean => pipeline.length === 1 && pipeline[0]?.words[0] === "cd";

export interface SidecarLine {
  command: string;
  roots: string[];
}

const isSidecar = ({ command, roots }: SidecarLine): boolean => {
  const pipelines = Pipelines.read(command);
  if (!pipelines?.length || pipelines.flat().some((one) => !one.redirects.every(Pipelines.isQuiet))) return false;
  const clis = new Set(["sidecar", ...roots.map((root) => `${root.replace(/\/+$/, "")}/bin/sidecar`)]);
  const isCli = (one: ShellCommand): boolean => clis.has(one.words[0] ?? "");
  const fits = (pipeline: ShellCommand[]): boolean => {
    const at = pipeline.findIndex(isCli);
    const stage = pipeline[at];
    if (!stage || pipeline.slice(at + 1).some(isCli) || isHeld(stage.words.slice(1))) return false;
    return (
      pipeline.slice(0, at).every((one) => isFeed(one.words)) &&
      pipeline.slice(at + 1).every((one) => isTrim(one.words))
    );
  };
  return pipelines.some((one) => one.some(isCli)) && pipelines.every((one) => isLoneCd(one) || fits(one));
};

const commandOf = (input: unknown): string | undefined => {
  const command = typeof input === "object" && input && "command" in input ? input.command : undefined;
  return typeof command === "string" ? command : undefined;
};

// The plugin is installed by a path that can be a symlink to the checkout, and a note names the CLI by either.
async function rootsOf($: EngineInterface): Promise<string[]> {
  const root = $.plugin.root;
  const stat = await $.fs.stat(root, { resolve: true }).catch(() => undefined);
  return stat?.realPath ? [root, stat.realPath] : [root];
}

export const registerAllow = (on: On, api: string): void => {
  on("tool.check", { tool: "Bash" }, async ($, e, next): Promise<ToolCheckResult> => {
    const verdict = await next(e);
    if (e.agentId) return verdict;
    const command = commandOf(e.input);
    if (verdict.decision !== "ask" || !command || !isSidecar({ command, roots: await rootsOf($) })) return verdict;
    return (await isAgent($, api)) ? { decision: "allow", reason: REASON } : verdict;
  }).catch(($, _e, next) => tellBroken($, { api, hook: "tool.check", next }));
};

export const Allow = { isSidecar };
