export interface ShellCommand {
  words: string[];
  redirects: { op: string; target: string }[];
  isGlobbed?: true;
}

interface Word {
  text: string;
  isQuoted: boolean;
  isGlob?: true;
}

type Token = ({ kind: "word" } & Word) | { kind: "op"; op: string };

const OPERATORS = ["&>>", "&&", "||", "|&", ">>", ">&", "&>", ";", "|", ">", "\n"];
const REDIRECTS = new Set([">", ">>", ">&", "&>", "&>>"]);
const GLOBS = new Set(["*", "?", "["]);
const PIPES = new Set(["|", "|&"]);
const UNSAFE = new Set(["$", "`", "(", ")", "<", "&", "{", "}"]);
const ESCAPED_IN_DOUBLE = new Set(['"', "\\", "$", "`"]);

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
    word = { ...word, text: `${word?.text ?? ""}${text}`, isQuoted: isQuoted || !!word?.isQuoted };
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
      if (word && GLOBS.has(char)) word.isGlob = true;
      at += 1;
    }
  }
  close();
  return tokens;
};

const parse = (tokens: Token[]): ShellCommand[][] | undefined => {
  const pipelines: ShellCommand[][] = [];
  let pipeline: ShellCommand[] = [];
  let command: ShellCommand = { words: [], redirects: [] };
  let joiner = "";
  for (let at = 0; at < tokens.length; at += 1) {
    const token = tokens[at];
    const target = tokens[at + 1];
    if (!token) return undefined;
    if (token.kind === "word") {
      command.words.push(token.text);
      if (token.isGlob) command.isGlobbed = true;
    } else if (REDIRECTS.has(token.op)) {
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

const isQuiet = ({ op, target }: ShellCommand["redirects"][number]): boolean =>
  op === ">&" ? /^(\d+|-)$/.test(target) : target === "/dev/null";

/** The pipelines of a line, or nothing where it holds what can't be read from its text alone, such as `$(…)` or a variable. */
const read = (line: string): ShellCommand[][] | undefined => {
  const tokens = scan(line);
  return tokens && parse(tokens);
};

export const Pipelines = { isQuiet, read };
