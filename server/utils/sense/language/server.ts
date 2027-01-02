import { spawn } from "node:child_process";
import { pathToFileURL } from "node:url";
import { createMessageConnection, StreamMessageReader, StreamMessageWriter } from "vscode-jsonrpc/node";
import type { ZodType } from "zod";
import { Env } from "../../../../lib/env.ts";
import type { CodeSpot } from "../../../../shared/types/code.ts";

export interface LanguageAsk<T> {
  method: string;
  params: object;
  shape: ZodType<T>;
}

export interface LanguageText {
  id: string;
  path: string;
  text: string;
}

interface LanguageAt {
  position: { character: number; line: number };
  textDocument: { uri: string };
}

/** How to start one. `options` are its own, sent once as it starts. */
export interface LanguageProgram {
  args: () => string[];
  key: string;
  options: () => object;
}

export interface LanguageServer {
  ask: <T>(asked: LanguageAsk<T>) => Promise<T>;
  at: (spot: CodeSpot) => LanguageAt;
  open: (file: LanguageText) => void;
  stop: () => void;
}

export interface LanguageServerOptions {
  onEnd: () => void;
  program: LanguageProgram;
  root: string;
}

const CAPABILITIES = {
  textDocument: { definition: { linkSupport: false }, hover: { contentFormat: ["markdown"] } },
  workspace: { configuration: true },
};

/** One language server over a checkout. It ends by itself once its input closes, so it never outlives Sidecar's server. */
const start = async ({ onEnd, program, root }: LanguageServerOptions): Promise<LanguageServer> => {
  const child = spawn(process.execPath, program.args(), {
    cwd: root,
    env: Env.inherit(),
    stdio: ["pipe", "pipe", "ignore"],
  });
  const line = createMessageConnection(new StreamMessageReader(child.stdout), new StreamMessageWriter(child.stdin));
  let held: (LanguageText & { version: number }) | undefined;

  child.stdin.on("error", () => undefined);
  child.on("error", () => line.dispose());
  child.on("exit", () => {
    line.dispose();
    onEnd();
  });
  line.onRequest("workspace/configuration", ({ items }: { items: unknown[] }) => items.map(() => ({})));
  line.onRequest("client/registerCapability", () => undefined);
  line.onRequest("window/workDoneProgress/create", () => undefined);
  line.listen();

  const ask = async <T>({ method, params, shape }: LanguageAsk<T>): Promise<T> =>
    shape.parse(await line.sendRequest<unknown>(method, params));

  const tell = (method: string, params: object): void => void line.sendNotification(method, params);

  const close = (path: string): void =>
    tell("textDocument/didClose", { textDocument: { uri: pathToFileURL(path).href } });

  // The one before closes last, because a server drops a project with no file open and would read all of it again.
  const open = (file: LanguageText): void => {
    const uri = pathToFileURL(file.path).href;
    if (held?.path === file.path) {
      if (held.text === file.text) return;
      held = { ...file, version: held.version + 1 };
      tell("textDocument/didChange", {
        contentChanges: [{ text: file.text }],
        textDocument: { uri, version: held.version },
      });
      return;
    }
    const before = held;
    held = { ...file, version: 1 };
    tell("textDocument/didOpen", { textDocument: { languageId: file.id, text: file.text, uri, version: 1 } });
    if (before) close(before.path);
  };

  const at = ({ column, line: row, path }: CodeSpot): LanguageAt => ({
    position: { character: column - 1, line: row - 1 },
    textDocument: { uri: pathToFileURL(path).href },
  });

  const uri = pathToFileURL(root).href;
  await line.sendRequest("initialize", {
    capabilities: CAPABILITIES,
    initializationOptions: program.options(),
    processId: process.pid,
    rootUri: uri,
    workspaceFolders: [{ name: root, uri }],
  });
  tell("initialized", {});

  return { ask, at, open, stop: () => void child.kill() };
};

export const LanguageServers = { start };
