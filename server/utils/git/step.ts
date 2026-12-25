import { Command, type CommandAnswer } from "../../../lib/command.ts";
import { homePath } from "../../../lib/file.ts";
import { Git, type GitCall } from "../../../lib/git.ts";

export interface StepCall extends GitCall {
  /** The program of a step that is not git's own. */
  bin?: "pnpm" | "rm";
}

/** Runs one step of what the user pressed. */
const run = ({ bin, ...call }: StepCall): Promise<CommandAnswer> => {
  if (!bin) return Git.answer(call);
  const { args, ...options } = call;
  return Command.answer([bin, ...args], options);
};

const printed = ({ args: [flag = "", dir = "", ...rest], bin }: StepCall): string =>
  [bin ?? "git", flag, homePath(dir), ...rest].join(" ");

export const Steps = { printed, run };
