import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import type { NotebookEvent } from "../../../shared/types/notebook.ts";
import { NotebookFormat } from "./format.ts";
import { Jupyter } from "./jupyter.ts";
import { NotebookPage } from "./page.ts";
import { NotebookPython } from "./python.ts";
import { NotebookRuns } from "./runs.ts";

const code = (id: string, source: string | string[]): Record<string, unknown> => ({
  cell_type: "code",
  execution_count: null,
  id,
  metadata: {},
  outputs: [],
  source,
});

const notebookOf = (cells: Record<string, unknown>[]): string =>
  JSON.stringify({
    cells,
    metadata: { kernelspec: { display_name: "Python 3", language: "python", name: "python3" } },
    nbformat: 4,
    nbformat_minor: 5,
  });

const python = NotebookPython.path();
const hasJupyter = spawnSync(python, ["-c", "import jupyter_server, ipykernel"]).status === 0;

const withEnv = async (vars: Record<string, string | undefined>, body: () => Promise<void>): Promise<void> => {
  const set = (values: Record<string, string | undefined>): void => {
    for (const [key, value] of Object.entries(values)) {
      if (value) process.env[key] = value;
      else delete process.env[key];
    }
  };
  const saved = Object.fromEntries(Object.keys(vars).map((key) => [key, process.env[key]]));
  set(vars);
  try {
    await body();
  } finally {
    set(saved);
  }
};

// ps, not pgrep, since pgrep cannot list processes at all while macOS's sysmond is down.
const childrenOf = (pid: number): string[] => {
  const listed = spawnSync("ps", ["-A", "-o", "ppid=,pid="], { encoding: "utf8" });
  assert.equal(listed.status, 0, "ps could not list processes");
  return listed.stdout
    .split("\n")
    .map((line) => line.trim().split(/\s+/))
    .filter(([parent, child]) => parent === `${pid}` && child !== `${listed.pid}`)
    .map(([, child]) => child ?? "");
};

after(async () => {
  await NotebookRuns.stopAll();
  assert.deepEqual(childrenOf(process.pid), [], "a process the test started is still running");
});

test("a notebook draws its prose, its code and Jupyter's outputs, with run buttons only where a run is heard", async () => {
  const notebook = NotebookFormat.parse(
    notebookOf([
      { cell_type: "markdown", id: "intro", metadata: {}, source: ["# Sales\n", "By region."] },
      {
        ...code("table", "df"),
        execution_count: 3,
        outputs: [
          {
            data: { "text/html": ["<table><tr><td>EU</td></tr></table>"], "text/plain": ["  EU"] },
            execution_count: 3,
            metadata: {},
            output_type: "execute_result",
          },
          { ename: "KeyError", evalue: "'x'", output_type: "error", traceback: ["\u001b[0;31mKeyError\u001b[0m: 'x'"] },
          { output_type: "something_new" },
        ],
      },
    ]),
  );
  if (!notebook) assert.fail("the notebook did not parse");
  assert.equal(NotebookFormat.titleOf(notebook), "Sales");

  const page = await NotebookPage.page({ notebook, title: "Sales" });
  assert.match(page, /<h1[^>]*>Sales<\/h1>/);
  assert.match(page, /data-cell="table"[^>]*data-kind="code"/);
  assert.match(page, /\[3\]/);
  assert.match(page, /<table><tr><td>EU<\/td><\/tr><\/table>/);
  assert.doesNotMatch(page, /  EU/);
  assert.match(page, /<span class="ansi-red-fg">KeyError<\/span>: &#x27;x&#x27;/);
  assert.match(page, /data-run-cell="table"/);

  const preview = await NotebookPage.page({ notebook, runnable: false, title: "Sales" });
  assert.doesNotMatch(preview, /data-run-cell/);
});

test("stopping Jupyter ends a server that ignores SIGTERM", async () => {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), "fake-jupyter-")));
  const pidFile = join(dir, "pid");
  const python = join(dir, "python");
  writeFileSync(
    python,
    `#!/usr/bin/env node
require("node:fs").writeFileSync(${JSON.stringify(pidFile)}, String(process.pid));
process.on("SIGTERM", () => {});
const port = Number(process.argv.find((arg) => arg.startsWith("--ServerApp.port=")).split("=")[1]);
require("node:http").createServer((_, reply) => reply.end("{}")).listen(port, "127.0.0.1");
setTimeout(() => process.exit(), 10000);
`,
    { mode: 0o755 },
  );
  const before = process.env.SIDECAR_PYTHON;
  process.env.SIDECAR_PYTHON = python;
  try {
    const options = { kernel: "python3", onClose: () => undefined, onMessage: () => undefined, path: "/fake.ipynb" };
    await Jupyter.open(options).catch(() => undefined);
    const pid = Number(readFileSync(pidFile, "utf8"));
    await Jupyter.stop(300);
    assert.throws(() => process.kill(pid, 0), { code: "ESRCH" });
  } finally {
    if (before) process.env.SIDECAR_PYTHON = before;
    else delete process.env.SIDECAR_PYTHON;
    rmSync(dir, { force: true, recursive: true });
  }
});

test("the notebooks Python is built once, SIDECAR_PYTHON replaces it and a failed install leaves nothing behind", async () => {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), "fake-python3-")));
  const built = join(dir, "built");
  mkdirSync(join(dir, "bin"));
  writeFileSync(
    join(dir, "bin", "python3"),
    `#!/usr/bin/env node
const { appendFileSync, mkdirSync, writeFileSync } = require("node:fs");
const folder = process.argv[4];
appendFileSync(${JSON.stringify(built)}, "x");
mkdirSync(folder + "/bin", { recursive: true });
writeFileSync(folder + "/bin/python", "#!/usr/bin/env node\\nif (process.env.PIP_FAILS) { console.error('ERROR: no network'); process.exit(1); }\\n", { mode: 0o755 });
`,
    { mode: 0o755 },
  );
  const folder = join(dir, "sidecar", "python");
  const env = { CLAUDE_CONFIG_DIR: dir, PATH: `${join(dir, "bin")}:${process.env.PATH}`, SIDECAR_PYTHON: undefined };
  try {
    await withEnv({ ...env, PIP_FAILS: "1" }, async () => {
      await assert.rejects(NotebookPython.ensure(), /Jupyter could not be installed: ERROR: no network/);
      assert.equal(existsSync(folder), false);
    });
    await withEnv(env, async () => {
      assert.equal(await NotebookPython.ensure(), join(folder, "bin", "python"));
      await NotebookPython.ensure();
    });
    await withEnv({ ...env, SIDECAR_PYTHON: "/own/python" }, async () => {
      assert.equal(await NotebookPython.ensure(), "/own/python");
    });
    assert.equal(readFileSync(built, "utf8"), "xx");
  } finally {
    rmSync(dir, { force: true, recursive: true });
  }
});

test(
  "a run executes the code cells in the notebook's folder, saves each one's outputs back and stops the queue at a failure",
  {
    skip: !hasJupyter && `needs Jupyter in ${python}, which the sidecar installs the first time a notebook runs`,
    timeout: 90_000,
  },
  async () => {
    const dir = realpathSync(mkdtempSync(join(tmpdir(), "notebook-")));
    const path = join(dir, "run.ipynb");
    writeFileSync(join(dir, "data.txt"), "42\n");
    writeFileSync(
      path,
      notebookOf([
        { cell_type: "markdown", id: "intro", metadata: {}, source: "# Run" },
        code("read", ["n = int(open('data.txt').read())\n", "print(n)"]),
        code("show", "n * 2"),
        code("fail", "1/0"),
        code("after", "print('never')"),
      ]),
    );
    const seen: NotebookEvent[] = [];
    const settled = new Promise<void>((done) => {
      const off = NotebookRuns.on(path, (event) => {
        seen.push(event);
        if (event.type === "cell" && event.cell === "after" && event.run === "cancelled") {
          off();
          done();
        }
      });
    });
    try {
      await NotebookRuns.run(path);
      await settled;
      const runs = seen.flatMap((event) =>
        event.type === "cell" && event.run !== "running" ? [`${event.cell} ${event.run}`] : [],
      );
      assert.deepEqual(runs, [
        "read queued",
        "show queued",
        "fail queued",
        "after queued",
        "read done",
        "show done",
        "fail failed",
        "after cancelled",
      ]);

      const saved = NotebookFormat.parse(readFileSync(path, "utf8"));
      const cells = new Map(saved?.cells.filter(NotebookFormat.isCode).map((cell) => [cell.id, cell]));
      assert.deepEqual(cells.get("read")?.outputs, [{ name: "stdout", output_type: "stream", text: ["42\n"] }]);
      assert.equal(cells.get("show")?.execution_count, 2);
      const shown = cells.get("show")?.outputs[0];
      assert.deepEqual(shown && "data" in shown ? shown.data : undefined, { "text/plain": ["84"] });
      assert.equal(cells.get("fail")?.outputs[0]?.output_type, "error");
      assert.deepEqual(cells.get("after")?.outputs, []);
      assert.ok(readFileSync(path, "utf8").startsWith('{\n "cells": [\n'), "saved with Jupyter's own indent");
    } finally {
      rmSync(dir, { force: true, recursive: true });
    }
  },
);
