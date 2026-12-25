import { EventEmitter } from "node:events";
import { readFile, writeFile } from "node:fs/promises";
import z from "zod";
import { errorText } from "../../../lib/text.ts";
import type { KernelState, NotebookEvent } from "../../../shared/types/notebook.ts";
import { Watched } from "../file/watch.ts";
import { type Notebook, NotebookFormat } from "./format.ts";
import { Jupyter, type JupyterKernel, type JupyterMessage } from "./jupyter.ts";
import { CellOutputs, type CellOutput } from "./output.ts";
import { NotebookPage } from "./page.ts";
import { NotebookPython } from "./python.ts";
import { JupyterUnavailable } from "./unavailable.ts";

interface Active extends CellOutput {
  cell: string;
  idle: boolean;
  kernel: string;
  msgId: string;
  replied: boolean;
}

interface Book {
  active?: Active;
  connection?: Promise<JupyterKernel>;
  flush?: ReturnType<typeof setTimeout>;
  isPumping: boolean;
  note?: string;
  path: string;
  queue: string[];
  state: KernelState;
}

const FLUSH_MS = 80;

const Reply = z.object({ execution_count: z.number().nullable().optional(), status: z.string() }); // external contract: Jupyter messaging
const Status = z.object({ execution_state: z.string() });

const books = new Map<string, Book>();
const events = new EventEmitter<{ event: [path: string, event: NotebookEvent] }>().setMaxListeners(0);

const tell = (book: Book, event: NotebookEvent): boolean => events.emit("event", book.path, event);

const bookOf = (path: string): Book => {
  const held = books.get(path);
  if (held) return held;
  const book: Book = { isPumping: false, path, queue: [], state: "off" };
  books.set(path, book);
  return book;
};

interface SetStateOptions {
  book: Book;
  state: KernelState;
  note?: string;
}

const setState = ({ book, state, note }: SetStateOptions): void => {
  if (book.state === state && book.note === note) return;
  book.state = state;
  book.note = note;
  tell(book, { note, state, type: "kernel" });
};

const read = async (path: string): Promise<Notebook> => {
  const notebook = NotebookFormat.parse(await readFile(path, "utf8"));
  if (!notebook) throw new Error(`${path} is not a notebook Sidecar can read`);
  return notebook;
};

const indexOf = (notebook: Notebook, key: string): number =>
  notebook.cells.findIndex((cell, index) => NotebookFormat.keyOf(cell, index) === key);

const save = async (path: string, { cell, count, outputs }: Active): Promise<void> => {
  const notebook = await read(path);
  const target = notebook.cells[indexOf(notebook, cell)];
  if (!target || !NotebookFormat.isCode(target)) return;
  target.outputs = outputs.map(CellOutputs.stored);
  target.execution_count = count ?? null; // external contract: nbformat
  await writeFile(path, NotebookFormat.write(notebook));
  Watched.own(path, await Watched.signatureOf(path));
};

const cancelQueue = (book: Book): void => {
  for (const cell of book.queue.splice(0)) tell(book, { cell, run: "cancelled", type: "cell" });
};

const halt = (book: Book, run: "cancelled" | "failed"): void => {
  const { active } = book;
  book.active = undefined;
  if (active) tell(book, { cell: active.cell, run, type: "cell" });
  cancelQueue(book);
};

const flush = (book: Book): void => {
  if (book.flush) return;
  book.flush = setTimeout(async () => {
    book.flush = undefined;
    const active = book.active;
    if (!active) return;
    const html = await NotebookPage.outputs(active.outputs);
    if (book.active === active)
      tell(book, { cell: active.cell, count: active.count, html, run: "running", type: "cell" });
  }, FLUSH_MS);
};

const finish = async (book: Book): Promise<void> => {
  const active = book.active;
  if (!active?.idle || !active.replied) return;
  book.active = undefined;
  clearTimeout(book.flush);
  book.flush = undefined;
  await save(book.path, active).catch((error: unknown) =>
    console.error(`[notebooks] could not save the outputs of ${active.cell} in ${book.path}`, error),
  );
  const html = await NotebookPage.outputs(active.outputs);
  tell(book, { cell: active.cell, count: active.count, html, run: active.failed ? "failed" : "done", type: "cell" });
  if (active.failed) cancelQueue(book);
  void pump(book, active.kernel);
};

const receive = (book: Book, { content, msgType, parent }: JupyterMessage): void => {
  const active = book.active;
  if (msgType === "status") {
    const { execution_state } = Status.parse(content);
    if (execution_state === "busy" || execution_state === "idle" || execution_state === "starting")
      setState({ book, state: execution_state });
    if (active && (execution_state === "restarting" || execution_state === "dead")) {
      halt(book, "failed");
      setState({ book, state: "starting", note: "The kernel died and is restarting" });
      return;
    }
    if (active && parent === active.msgId && execution_state === "idle") {
      active.idle = true;
      void finish(book);
    }
    return;
  }
  if (!active || parent !== active.msgId) return;
  if (msgType === "execute_reply") {
    const reply = Reply.parse(content);
    active.replied = true;
    active.failed ||= reply.status !== "ok";
    active.count = reply.execution_count ?? active.count;
    void finish(book);
    return;
  }
  if (CellOutputs.hear(active, { msgType, content })) flush(book);
};

const lost = (book: Book): void => {
  book.connection = undefined;
  halt(book, "failed");
  setState({ book, state: "off", note: "The kernel stopped. Running a cell starts a new one." });
};

const connect = (book: Book, kernel: string): Promise<JupyterKernel> => {
  book.connection ??= Jupyter.open({
    kernel,
    onClose: () => lost(book),
    onMessage: (message) => receive(book, message),
    path: book.path,
  }).catch((error: unknown) => {
    book.connection = undefined;
    throw error;
  });
  return book.connection;
};

const pump = async (book: Book, kernel: string): Promise<void> => {
  if (book.active || book.isPumping) return;
  book.isPumping = true;
  try {
    while (!book.active && book.queue.length) {
      if (!book.connection) setState({ book, note: NotebookPython.missing(), state: "starting" });
      const connection = await connect(book, kernel);
      const notebook = await read(book.path);
      const cell = book.queue.shift() ?? "";
      const target = notebook.cells[indexOf(notebook, cell)];
      if (!target || !NotebookFormat.isCode(target)) {
        tell(book, { cell, run: "cancelled", type: "cell" });
        continue;
      }
      const msgId = connection.execute(NotebookFormat.textOf(target.source));
      book.active = { ...CellOutputs.blank(), cell, idle: false, kernel, msgId, replied: false };
      tell(book, { cell, html: "", run: "running", type: "cell" });
    }
  } catch (error) {
    const missing = error instanceof JupyterUnavailable;
    const reason = errorText(error);
    if (!missing) console.error(`[notebooks] could not run ${book.path}`, error);
    cancelQueue(book);
    setState({
      book,
      state: missing ? "missing" : "dead",
      note: missing ? reason : `The kernel could not start: ${reason}`,
    });
  } finally {
    book.isPumping = false;
  }
};

const run = async (path: string, cells?: string[]): Promise<void> => {
  const book = bookOf(path);
  const notebook = await read(path);
  const code = notebook.cells.flatMap((cell, index) =>
    NotebookFormat.isCode(cell) ? [NotebookFormat.keyOf(cell, index)] : [],
  );
  for (const cell of cells ? cells.filter((one) => code.includes(one)) : code) {
    if (book.queue.includes(cell) || book.active?.cell === cell) continue;
    book.queue.push(cell);
    tell(book, { cell, run: "queued", type: "cell" });
  }
  void pump(book, NotebookFormat.kernelOf(notebook));
};

const interrupt = async (path: string): Promise<void> => {
  const book = bookOf(path);
  cancelQueue(book);
  await (await book.connection)?.interrupt();
};

const restart = async (path: string): Promise<void> => {
  const book = bookOf(path);
  halt(book, "cancelled");
  const connection = await book.connection;
  if (!connection) return;
  setState({ book, state: "starting" });
  await connection.restart();
};

const snapshot = async (path: string): Promise<NotebookEvent[]> => {
  const book = bookOf(path);
  const active = book.active;
  const running: NotebookEvent[] = active
    ? [
        {
          cell: active.cell,
          count: active.count,
          html: await NotebookPage.outputs(active.outputs),
          run: "running",
          type: "cell",
        },
      ]
    : [];
  return [
    { note: book.note, state: book.state, type: "kernel" },
    ...running,
    ...book.queue.map((cell): NotebookEvent => ({ cell, run: "queued", type: "cell" })),
  ];
};

const on = (path: string, handler: (event: NotebookEvent) => void): (() => void) => {
  const listener = (at: string, event: NotebookEvent): void => {
    if (at === path) handler(event);
  };
  events.on("event", listener);
  return () => events.off("event", listener);
};

const stopAll = async (): Promise<void> => {
  await Promise.all([...books.values()].map(async (book) => (await book.connection?.catch(() => undefined))?.close()));
  books.clear();
  await Jupyter.stop();
};

export const NotebookRuns = { interrupt, on, restart, run, snapshot, stopAll };
