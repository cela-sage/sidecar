import type { EngineInterface, Register, ToolCheckResult } from "claude-code";

type On = Parameters<Register>[0];

interface Word {
  text: string;
  isQuoted: boolean;
}

type Token = ({ kind: "word" } & Word) | { kind: "op"; op: string };

interface Command {
  words: string[];
  redirects: { op: string; target: string }[];
}

const OPERATORS = ["&>>", "&&", "||", "|&", ">>", ">&", "&>", ";", "|", ">", "\n"];
const REDIRECTS = new Set([">", ">>", ">&", "&>", "&>>"]);
const PIPES = new Set(["|", "|&"]);
const UNSAFE = new Set(["$", "`", "(", ")", "<", "&", "{", "}"]);
const ESCAPED_IN_DOUBLE = new Set(['"', "\\", "$", "`"]);
const REASON = "Sidecar's own CLI, which gates its risky verbs itself";

const doubleQuoted = (line: string, from: number): { text: string; end: number } | undefined => {
  let text = "";
  for (let at = from; at < line.length; at += 1) {
    const char = line.charAt(at);
    const next = line.charAt(at + 1);
    if (char === '"') return { text, end: at + 1 };
    if (char === "$" || char === "`") return undefined;
    if (char === "\\" && (next === "\n" || ESCAPED_IN_DOUBLE.has(next))) {
      if (next !== "\n") text += next;
      at += 1;
    } else text += char;
  }
  return undefined;
};

const scan = (line: string): Token[] | undefined => {
  const tokens: Token[] = [];
  let word: Word | undefined;
  const add = (text: string, isQuoted: boolean): void => {
    word = { text: `${word?.text ?? ""}${text}`, isQuoted: isQuoted || !!word?.isQuoted };
  };
  const close = (): void => {
    if (word) tokens.push({ kind: "word", ...word });
    word = undefined;
  };
  for (let at = 0; at < line.length;) {
    const char = line.charAt(at);
    const op = OPERATORS.find((one) => line.startsWith(one, at));
    if (char === " " || char === "\t") {
      close();
      at += 1;
    } else if (char === "\\") {
      if (at + 1 >= line.length) return undefined;
      if (line.charAt(at + 1) !== "\n") add(line.charAt(at + 1), true);
      at += 2;
    } else if (char === "'") {
      const shut = line.indexOf("'", at + 1);
      if (shut < 0) return undefined;
      add(line.slice(at + 1, shut), true);
      at = shut + 1;
    } else if (char === '"') {
      const read = doubleQuoted(line, at + 1);
      if (!read) return undefined;
      add(read.text, true);
      at = read.end;
    } else if (op) {
      const isFd = op.startsWith(">") && !!word && !word.isQuoted && /^\d+$/.test(word.text);
      if (isFd) word = undefined;
      else close();
      tokens.push({ kind: "op", op });
      at += op.length;
    } else if (UNSAFE.has(char) || (char === "#" && !word)) return undefined;
    else {
      add(char, false);
      at += 1;
    }
  }
  close();
  return tokens;
};

const parse = (tokens: Token[]): Command[][] | undefined => {
  const pipelines: Command[][] = [];
  let pipeline: Command[] = [];
  let command: Command = { words: [], redirects: [] };
  let joiner = "";
  for (let at = 0; at < tokens.length; at += 1) {
    const token = tokens[at];
    const target = tokens[at + 1];
    if (!token) return undefined;
    if (token.kind === "word") command.words.push(token.text);
    else if (REDIRECTS.has(token.op)) {
      if (target?.kind !== "word") return undefined;
      command.redirects.push({ op: token.op, target: target.text });
      at += 1;
    } else if (!command.words.length) {
      if (token.op !== "\n" || pipeline.length || command.redirects.length) return undefined;
    } else {
      pipeline.push(command);
      command = { words: [], redirects: [] };
      joiner = token.op;
      if (PIPES.has(token.op)) continue;
      pipelines.push(pipeline);
      pipeline = [];
    }
  }
  if (command.words.length) pipeline.push(command);
  else if (command.redirects.length || (joiner && joiner !== ";" && joiner !== "\n")) return undefined;
  if (pipeline.length) pipelines.push(pipeline);
  return pipelines;
};

const isQuiet = ({ op, target }: Command["redirects"][number]): boolean =>
  op === ">&" ? /^(\d+|-)$/.test(target) : target === "/dev/null";

const flagged = (words: string[], names: string[]): boolean =>
  words.some((one) => names.some((name) => one === name || one.startsWith(`${name}=`)));

const valuesOf = (words: string[], name: string): string[] =>
  words.flatMap((one, at) => {
    if (one === name) return [words[at + 1] ?? ""];
    return one.startsWith(`${name}=`) ? [one.slice(name.length + 1)] : [];
  });

const isLocalArtifact = (given: string): boolean => /^[/~.]/.test(given) || /^[\w-]+(\.(html|ipynb|md))?$/.test(given);

// Each runs any command or page as the user, points the app at any host, moves a seat or spends on a start, so the classifier keeps them.
const HELD: Record<string, (words: string[]) => boolean> = {
  probe: () => true,
  check: () => true,
  open: (words) => valuesOf(words, "--artifact").some((one) => !isLocalArtifact(one)),
  seat: (words) => flagged(words, ["--team", "--domain", "--ticket"]),
  relay: (words) => flagged(words, ["--new"]) && flagged(words, ["--cwd", "--model", "--effort"]),
};

const isHeld = ([verb = "", ...words]: string[]): boolean => HELD[verb]?.(words) ?? false;

const isFeed = ([name, ...args]: string[]): boolean => name === "cat" || (name === "printf" && !args.includes("-v"));

const isTrim = ([name = "", ...args]: string[]): boolean =>
  (name === "head" || name === "tail") && args.every((one) => /^(-[a-z]+\d*|[-+]?\d+)$/i.test(one));

const isLoneCd = (pipeline: Command[]): boolean => pipeline.length === 1 && pipeline[0]?.words[0] === "cd";

export interface SidecarLine {
  command: string;
  roots: string[];
}

const isSidecar = ({ command, roots }: SidecarLine): boolean => {
  const tokens = scan(command);
  const pipelines = tokens && parse(tokens);
  if (!pipelines?.length || pipelines.flat().some((one) => !one.redirects.every(isQuiet))) return false;
  const clis = new Set(["sidecar", ...roots.map((root) => `${root.replace(/\/+$/, "")}/bin/sidecar`)]);
  const isCli = (one: Command): boolean => clis.has(one.words[0] ?? "");
  const fits = (pipeline: Command[]): boolean => {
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

// A conversation with no seat meets the classifier as before, since the CLI's own gates read the seat.
// The plugin is installed by a path that can be a symlink to the checkout, and a note names the CLI by either.
async function rootsOf($: EngineInterface): Promise<string[]> {
  const root = $.plugin.root;
  const stat = await $.fs.stat(root, { resolve: true }).catch(() => undefined);
  return stat?.realPath ? [root, stat.realPath] : [root];
}

async function isSeated($: EngineInterface, api: string): Promise<boolean> {
  const id = await $.session.id();
  const reply = await $.http.fetch(`${api}/api/sessions/${id.slice(0, 8)}/seat`);
  const said: unknown = reply.ok ? JSON.parse(reply.text) : undefined;
  return !!said && typeof said === "object" && "seat" in said && !!said.seat;
}

export const registerAllow = (on: On, api: string): void => {
  on("tool.check", { tool: "Bash" }, async ($, e, next): Promise<ToolCheckResult> => {
    const verdict = await next(e);
    if (e.agentId) return verdict;
    const command = commandOf(e.input);
    if (verdict.decision !== "ask" || !command || !isSidecar({ command, roots: await rootsOf($) })) return verdict;
    const isAllowed = await isSeated($, api).catch(() => false);
    return isAllowed ? { decision: "allow", reason: REASON } : verdict;
  });
};

export const Allow = { isSidecar };
