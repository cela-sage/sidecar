import { basename } from "node:path";
import { Pace } from "../../../lib/pace.ts";
import { type FrontProcess, Processes } from "../../../lib/processes.ts";
import { DockTabs } from "../dock/index.ts";

export interface SuggestionPlace {
  folder: string;
  shell: string;
}

interface FrontShell extends FrontProcess {
  shell: string;
}

const SHELLS = new Set(["bash", "elvish", "fish", "ksh", "mksh", "nu", "osh", "pwsh", "tcsh", "xonsh", "yash", "zsh"]);
const DRAWS = { every: 40, within: 400 };

// A shell given a file or a command to run is a script, and a question it asks is not a prompt.
const shellOf = (command: string): string | undefined => {
  const [program = "", ...args] = command.split(/\s+/);
  const name = basename(program).replace(/^-/, "");
  const isScript = args.some((arg) => !arg.startsWith("-") || /^-[a-z]*c$/.test(arg));
  return SHELLS.has(name) && !isScript ? name : undefined;
};

const frontOf = async (terminal: string): Promise<FrontShell | undefined> => {
  const pid = DockTabs.shellPid(terminal);
  const front = pid ? await Processes.frontOf(pid) : undefined;
  const shell = front && shellOf(front.command);
  return shell ? { ...front, shell } : undefined;
};

// The `?` can come in before the prompt has drawn, and by then the shell is already in front.
const isReady = async (terminal: string): Promise<boolean> => {
  const front = await frontOf(terminal);
  return !!front && Pace.until(() => Processes.takesKeys(front.tty), DRAWS);
};

const placeOf = async (terminal: string): Promise<SuggestionPlace | undefined> => {
  const front = await frontOf(terminal);
  const folder = front && (await Processes.folderOf(front.pid));
  return folder ? { folder, shell: front.shell } : undefined;
};

export const SuggestionPrompt = { isReady, placeOf };
