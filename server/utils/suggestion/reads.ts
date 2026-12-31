import { Pipelines, type ShellCommand } from "../../../shared/utils/pipeline.ts";

export interface SuggestionRun {
  command: string;
  shell: string;
}

type Fits = (args: string[]) => boolean;

const ANY = [
  "basename cat cd cksum cmp column comm cut df diff dirname du echo egrep fgrep grep head id jq ls",
  "md5 nl ps pwd shasum stat sw_vers tail tr true uptime vm_stat wc which whoami",
].flatMap((names) => names.split(" "));

const POSIX = new Set(["bash", "ksh", "mksh", "osh", "yash", "zsh"]);
const HISTORY = /![^\s=(]/;
const LISTS = new Set(["--contains", "--list", "--merged", "--no-merged"]);
const SHOWS = new Set([...LISTS, "--all", "--remotes", "--show-current", "--verbose", "-a", "-r", "-v", "-vv"]);

const without =
  (...flags: string[]): Fits =>
  (args) =>
    !args.some((arg) => flags.some((flag) => arg.startsWith(flag)));

// One dash can hold several letters, so `-uo` writes as `-o` does.
const withoutLetter =
  (letter: string, ...flags: string[]): Fits =>
  (args) =>
    without(...flags)(args) && !args.some((arg) => /^-\w/.test(arg) && arg.includes(letter));

const only =
  (...allowed: string[]): Fits =>
  (args) =>
    allowed.includes(args.join(" "));

const isBranchList: Fits = (args) =>
  args.every((arg) => !arg.startsWith("-") || SHOWS.has(arg)) &&
  (args.every((arg) => arg.startsWith("-")) || LISTS.has(args[0] ?? ""));

const shows = without("--ou", "--ext", "--textc");

const GIT: Record<string, Fits> = {
  blame: shows,
  branch: isBranchList,
  describe: shows,
  diff: shows,
  log: shows,
  "ls-files": shows,
  remote: only("", "-v"),
  "rev-list": shows,
  "rev-parse": shows,
  shortlog: shows,
  show: shows,
  stash: only("list"),
  status: shows,
  tag: only("", "-l", "--list"),
};

const isGitRead: Fits = ([first = "", ...rest]) => {
  if (first === "--no-pager") return isGitRead(rest);
  return Object.hasOwn(GIT, first) && !!GIT[first]?.(rest);
};

const isDockerRead: Fits = ([first = "", second = ""]) =>
  ["images", "info", "ps", "version"].includes(first) || (first === "compose" && ["ls", "ps"].includes(second));

// What each may be given and still only read, a shortened flag such as `--outp` included. What writes or runs another program waits for Enter.
const SOME: Record<string, Fits> = {
  date: (args) => args.every((arg) => arg === "-u" || arg.startsWith("+")),
  docker: isDockerRead,
  file: withoutLetter("C", "--c"),
  find: without("-exec", "-ok", "-delete", "-fprint", "-fls"),
  git: isGitRead,
  hostname: only(""),
  ifconfig: (args) => args.length < 2,
  ipconfig: ([first]) => first === "getifaddr",
  lsof: withoutLetter("D"),
  networksetup: ([first = ""]) => /^-(get|list)/.test(first),
  rg: without("--pre", "--hostname-bin"),
  sort: withoutLetter("o", "--o", "--co"),
  tree: withoutLetter("o", "--o"),
  uname: withoutLetter("S"),
  uniq: (args) => args.every((arg) => arg.startsWith("-")),
};

const reads = ({ isGlobbed, redirects, words: [program = "", ...args] }: ShellCommand): boolean => {
  if (!redirects.every(Pipelines.isQuiet)) return false;
  if (ANY.includes(program)) return true;
  return !isGlobbed && Object.hasOwn(SOME, program) && !!SOME[program]?.(args);
};

// Past this family a quote or a backslash can end somewhere else, so one word here could be a command there.
const isReadAlike = ({ command, shell }: SuggestionRun): boolean =>
  POSIX.has(shell) || !(shell === "fish" ? /[\\#]/ : /[\\#'"]/).test(command);

// Claude rates its own command, and a folder's name can talk it into a wrong rating, so this decides by the text alone.
const isReadOnly = ({ command, shell }: SuggestionRun): boolean => {
  if (command.includes("\n") || HISTORY.test(command) || !isReadAlike({ command, shell })) return false;
  const commands = Pipelines.read(command)?.flat();
  return !!commands?.length && commands.every(reads);
};

export const SuggestionReads = { isReadOnly };
