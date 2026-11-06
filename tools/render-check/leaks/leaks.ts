import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { existsSync, mkdirSync, realpathSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { Report, until } from "../support/browser/page.ts";
import { RenderQueue } from "../support/runs/queue.ts";

const { check } = Report;

interface Row {
  pid: number;
  ppid: number;
  command: string;
}

interface Run {
  child: ChildProcess;
  ended: Promise<number | undefined>;
  home: string;
  loopback: string;
  daemons: number[];
  tree: number[];
  servers: number[];
}

const SERVER_FILE = ".output/server/index.mjs";
const RUN = join(dirname(fileURLToPath(import.meta.url)), "run.ts");
const TMP = realpathSync(tmpdir());
const REAL_JSON = join(homedir(), ".claude", "daemon.json");
const IDLE = "setInterval(() => {}, 1 << 30)";

const processes = (): Row[] =>
  spawnSync("ps", ["-axww", "-o", "pid=,ppid=,command="], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 })
    .stdout.split("\n")
    .flatMap((line) => {
      const found = /^\s*(\d+)\s+(\d+)\s+(.*)$/.exec(line);
      return found ? [{ pid: Number(found[1]), ppid: Number(found[2]), command: found[3] ?? "" }] : [];
    });

const alive = (pid: number): boolean => processes().some((row) => row.pid === pid);

const descendants = (rows: Row[], roots: number[]): number[] => {
  const found = new Set<number>();
  let level = roots;
  while (level.length) {
    level = rows.filter((row) => level.includes(row.ppid) && !found.has(row.pid)).map((row) => row.pid);
    for (const pid of level) found.add(pid);
  }
  return [...found];
};

const daemonsIn = (home: string): number[] =>
  processes()
    .filter((row) => / daemon run /.test(row.command) && row.command.includes(home))
    .map((row) => row.pid);

const serversIn = (home: string): number[] => {
  const candidates = processes().filter((row) => row.command.includes(SERVER_FILE));
  if (!candidates.length) return [];
  const listed = spawnSync("ps", ["eww", "-p", candidates.map((row) => row.pid).join(","), "-o", "pid=,command="], {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
  return listed.stdout.split("\n").flatMap((line) => {
    const found = /^\s*(\d+)\s+(.*)$/.exec(line);
    return found && (found[2] ?? "").includes(`CLAUDE_CONFIG_DIR=${home}/`) ? [Number(found[1])] : [];
  });
};

const listening = async (url: string): Promise<boolean> =>
  !!(await fetch(`${url}/manifest.webmanifest`, { signal: AbortSignal.timeout(2000) }).catch(() => undefined))?.ok;

const launch = async (): Promise<Run> => {
  const child = spawn(process.execPath, ["--experimental-strip-types", RUN], {
    stdio: ["pipe", "pipe", "pipe"],
    env: { ...process.env, [RenderQueue.heldKey]: "1" },
  });
  let errors = "";
  child.stderr?.on("data", (chunk: Buffer) => void (errors += chunk.toString()));
  const ended = new Promise<number | undefined>((done) => child.once("exit", (code) => done(code ?? undefined)));
  const ready = await new Promise<{ home: string; loopback: string }>((resolve, reject) => {
    let pending = "";
    const timer = setTimeout(() => reject(new Error("a run never got ready")), 90_000);
    child.stdout?.on("data", (chunk: Buffer) => {
      const lines = (pending + chunk.toString()).split("\n");
      pending = lines.pop() ?? "";
      for (const line of lines) {
        if (!line.startsWith("{")) {
          if (line) console.log(`  run: ${line}`);
          continue;
        }
        clearTimeout(timer);
        resolve(JSON.parse(line) as { home: string; loopback: string });
      }
    });
    child.once("exit", (code) => {
      clearTimeout(timer);
      reject(new Error(`a run ended with ${String(code)} before it was ready: ${errors.trim().split("\n").at(-1)}`));
    });
  });
  await until(async () => descendants(processes(), daemonsIn(ready.home)).length > 0, 20_000);
  const daemons = daemonsIn(ready.home);
  return { child, ended, ...ready, daemons, tree: descendants(processes(), daemons), servers: serversIn(ready.home) };
};

const leftOf = (run: Run): number[] => {
  const rows = processes();
  const named = rows.filter((row) => row.command.includes(run.home)).map((row) => row.pid);
  const all = [...run.daemons, ...run.tree, ...run.servers, ...named, ...serversIn(run.home)];
  return [...new Set(all)].filter((pid) => rows.some((row) => row.pid === pid));
};

const plant = (config?: string): ChildProcess => {
  const { CLAUDE_CONFIG_DIR: _, ...rest } = process.env;
  return spawn(process.execPath, ["-e", IDLE, "--", join(TMP, SERVER_FILE)], {
    env: config ? { ...rest, CLAUDE_CONFIG_DIR: config } : rest,
    stdio: "ignore",
  });
};

const probe = (queue?: string): ChildProcess => {
  const { SIDECAR_RENDER_QUEUE: _, ...rest } = process.env;
  return spawn(process.execPath, ["--input-type=module", "-e", `// render-check/support/runs/queue.ts\n${IDLE}`], {
    env: queue ? { ...rest, SIDECAR_RENDER_QUEUE: queue } : rest,
    stdio: "ignore",
  });
};

const standIn = (cwd: string, ...extra: string[]): ChildProcess =>
  spawn(
    process.execPath,
    [
      "-e",
      IDLE,
      "--",
      "daemon",
      "run",
      ...extra,
      "--origin",
      "transient",
      "--spawned-by",
      JSON.stringify({ label: "claude --bg", cwd }),
    ],
    { stdio: "ignore" },
  );

const aged = (path: string, minutes: number): void => {
  const then = new Date(Date.now() - minutes * 60_000);
  utimesSync(path, then, then);
};

const folder = (name: string, quietMinutes: number, log?: string): string => {
  const path = join(TMP, name);
  mkdirSync(path, { recursive: true });
  if (log) writeFileSync(join(path, log), "");
  aged(log ? join(path, log) : path, quietMinutes);
  aged(path, quietMinutes);
  return path;
};

const startOf = (pid: number): string =>
  spawnSync("ps", ["-o", "lstart=", "-p", String(pid)], { encoding: "utf8" })
    .stdout.replace(/\s+/g, " ")
    .trim();

const mark = (path: string, pid: number, started: string): void =>
  writeFileSync(join(path, "owner.json"), JSON.stringify({ pid, started }));

const realDaemons = (): number[] =>
  processes()
    .filter((row) => / daemon run /.test(row.command) && row.command.includes(`--json-path ${REAL_JSON}`))
    .map((row) => row.pid);

const runs: Run[] = [];
const spawned: ChildProcess[] = [];
const made: string[] = [];
const realBefore = realDaemons();
const leave = await RenderQueue.take();

try {
  console.log("--- a live control run, a stand-in for the real daemon and what an old run leaves");
  const control = await launch();
  runs.push(control);
  check(
    "a run starts a real daemon with its spare hosts, and a server",
    control.daemons.length === 1 && control.tree.length > 0 && control.servers.length === 1,
    `${control.daemons} ${control.tree.length} ${control.servers}`,
  );

  const real = standIn(join(TMP, "sidecar-isolated-NoSuchRun", "work"), "--json-path", REAL_JSON);
  const orphan = standIn(join(TMP, "sidecar-isolated-NoSuchRun", "work"));
  const oldQuiet = folder("sidecar-isolated-OldQuiet", 31, "server.log");
  const oldBusy = folder("sidecar-isolated-OldBusy", 5, "server.log");
  const quietDaemon = standIn(join(oldQuiet, "work"));
  const busyDaemon = standIn(join(oldBusy, "work"));
  const reused = folder("sidecar-isolated-ReusedPid", 0, "server.log");
  const owned = folder("sidecar-isolated-OwnedByUs", 31, "server.log");
  const unused = folder("sidecar-render-check-OldUnused", 10);
  const fresh = folder("sidecar-render-check-NewUnused", 0);
  mark(reused, process.pid, "Mon Jan 1 00:00:00 2001");
  mark(owned, process.pid, startOf(process.pid));
  const lostServer = plant(join(TMP, "sidecar-isolated-NoSuchRun", ".claude"));
  const liveServer = plant(join(control.home, ".claude"));
  const busyServer = plant(join(oldBusy, ".claude"));
  const bareServer = plant();
  const queueRun = folder("render-queue-LiveRun", 0);
  const lostProbe = probe(join(TMP, "render-queue-NoSuchRun", "queue"));
  const liveProbe = probe(join(queueRun, "queue"));
  const bareProbe = probe();
  spawned.push(real, orphan, quietDaemon, busyDaemon, lostServer, liveServer, busyServer, bareServer);
  spawned.push(lostProbe, liveProbe, bareProbe);
  made.push(oldQuiet, oldBusy, reused, owned, unused, fresh, queueRun);

  console.log("--- three runs that end badly");
  const [byTerm, byThrow, byKill] = await Promise.all([launch(), launch(), launch()]);
  if (!byTerm || !byThrow || !byKill) throw new Error("a run did not start");
  runs.push(byTerm, byThrow, byKill);

  byTerm.child.kill("SIGTERM");
  await byTerm.ended;
  check("SIGTERM leaves no daemon, child or server", leftOf(byTerm).length === 0, leftOf(byTerm).join(" "));
  check("and no folder", !existsSync(byTerm.home), byTerm.home);

  byThrow.child.stdin?.write("throw\n");
  await byThrow.ended;
  check("a throw leaves no daemon, child or server", leftOf(byThrow).length === 0, leftOf(byThrow).join(" "));
  check("and no folder", !existsSync(byThrow.home), byThrow.home);

  byKill.child.kill("SIGKILL");
  await byKill.ended;
  check(
    "SIGKILL cannot clean up, so its daemon, server and folder are still there",
    byKill.daemons.some(alive) && byKill.servers.some(alive) && existsSync(byKill.home),
    `${leftOf(byKill).length} processes`,
  );

  console.log("--- the next start");
  const next = await launch();
  runs.push(next);
  check("it stops what the killed run left behind", leftOf(byKill).length === 0, leftOf(byKill).join(" "));
  check("its server included", byKill.servers.length > 0 && !byKill.servers.some(alive), byKill.servers.join(" "));
  check("and removes its folder", !existsSync(byKill.home), byKill.home);
  check("it stops a server whose folder is already gone", !alive(lostServer.pid ?? 0));
  check("it stops a daemon whose folder is already gone", !alive(orphan.pid ?? 0));
  check("it stops a render queue test probe whose folder is already gone", !alive(lostProbe.pid ?? 0));
  check(
    "it stops the daemon of an old run, and removes its folder, once its log has been quiet for 30 minutes",
    !alive(quietDaemon.pid ?? 0) && !existsSync(oldQuiet),
  );
  check(
    "it leaves the daemon and folder of an old run whose log is still being written",
    alive(busyDaemon.pid ?? 0) && existsSync(oldBusy),
  );
  check("it removes a folder whose owner pid now belongs to another process", !existsSync(reused));
  check("it keeps a folder whose owner still runs, however quiet its log", existsSync(owned));
  check("it removes a Chrome profile nobody uses", !existsSync(unused));
  check("and leaves a new one", existsSync(fresh));

  console.log("--- what must survive");
  check(
    "a second live run keeps its daemon and its folder",
    control.daemons.every(alive) && existsSync(control.home),
    control.daemons.join(" "),
  );
  check("and its server still answers", await listening(control.loopback));
  check("a server planted in a live folder survives", alive(liveServer.pid ?? 0));
  check("so does one in an old run's folder whose log is still being written", alive(busyServer.pid ?? 0));
  check("and one with no CLAUDE_CONFIG_DIR, like the shared server", alive(bareServer.pid ?? 0));
  check("a render queue test probe whose folder exists survives", alive(liveProbe.pid ?? 0));
  check("and one with no SIDECAR_RENDER_QUEUE", alive(bareProbe.pid ?? 0));
  check("a stand-in for the real daemon is still running", alive(real.pid ?? 0));
  check("the real daemon, if there is one, is still running", realBefore.every(alive), realBefore.join(" "));

  console.log("--- a clean close");
  liveServer.kill("SIGKILL");
  await until(async () => !alive(liveServer.pid ?? 0), 5000);
  for (const run of [next, control]) {
    run.child.stdin?.write("close\n");
    const code = await Promise.race([run.ended, sleep(30_000)]);
    check(
      "close() leaves no daemon, child, server or folder",
      code === 0 && leftOf(run).length === 0 && !existsSync(run.home),
      `${String(code)} ${leftOf(run).join(" ")}`,
    );
  }
} catch (error) {
  check("the check ran to its end", false, String(error));
} finally {
  for (const child of spawned) child.kill("SIGKILL");
  for (const run of runs) {
    run.child.kill("SIGKILL");
    const rows = processes();
    for (const pid of [...run.daemons, ...run.tree, ...run.servers, ...serversIn(run.home)])
      if (rows.some((row) => row.pid === pid)) process.kill(pid, "SIGKILL");
    rmSync(run.home, { recursive: true, force: true });
  }
  for (const path of made) rmSync(path, { recursive: true, force: true });
  leave();
}
Report.finish();
