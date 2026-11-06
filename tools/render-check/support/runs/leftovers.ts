import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";

export interface Proc {
  pid: number;
  ppid: number;
  started: string;
  megabytes: number;
  command: string;
}

export interface Census {
  daemons: number;
  servers: number;
  probes: number;
  processes: number;
  megabytes: number;
  folders: number;
  folderMegabytes: number;
}

export interface Swept {
  before: Census;
  after: Census;
  stopped: number[];
  removed: string[];
  kept: string[];
}

interface Owner {
  pid: number;
  started: string;
}

interface Ours {
  row: Proc;
  folder: string;
}

const MARK = "owner.json";
const QUIET_MS = 30 * 60_000;
const YOUNG_MS = 2 * 60_000;
const ISOLATED = /^sidecar-isolated-[A-Za-z0-9]+$/;
const PROFILE = /^sidecar-render-check-[A-Za-z0-9]+$/;
const ROW = /^\s*(\d+)\s+(\d+)\s+(\d+)\s+([A-Z][a-z]{2}\s+[A-Z][a-z]{2}\s+\d{1,2}\s+[\d:]{8}\s+\d{4})\s+(.*)$/;
const SERVER_FILE = ".output/server/index.mjs";
const CONFIG_DIR = /(?:^|\s)CLAUDE_CONFIG_DIR=(\S+)/;
const SPAWNED_BY = /--spawned-by (\{.*\})\s*$/;
const ISOLATED_PATH = /^(.*\/sidecar-isolated-[A-Za-z0-9]+)(?:\/|$)/;
const SPARE_DIR = /(\/tmp\/cc-daemon-\d+)\/([0-9a-f]+)\//g;
const PROBE = ["--input-type=module", "render-check/support/runs/queue.ts"];
const QUEUE_DIR = /(?:^|\s)SIDECAR_RENDER_QUEUE=(\S+)/;
const PROBE_PATH = /^(.*\/render-queue-[A-Za-z0-9]+)(?:\/|$)/;

const pause = (ms: number): void => void Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const clean = (stamp: string): string => stamp.replace(/\s+/g, " ").trim();

const table = (): Proc[] => {
  const listed = spawnSync("ps", ["-axww", "-o", "pid=,ppid=,rss=,lstart=,command="], {
    encoding: "utf8",
    maxBuffer: 128 * 1024 * 1024,
  });
  return listed.stdout.split("\n").flatMap((line) => {
    const found = ROW.exec(line);
    if (!found) return [];
    const [, pid = "", ppid = "", rss = "", started = "", command = ""] = found;
    return [{ pid: Number(pid), ppid: Number(ppid), started: clean(started), megabytes: Number(rss) / 1024, command }];
  });
};

const startOf = (pid: number, rows: Proc[] = table()): string | undefined =>
  rows.find((one) => one.pid === pid)?.started;

const isRealDaemon = (command: string): boolean =>
  /--json-path\s/.test(command) || command.includes(join(homedir(), ".claude", "daemon.json"));

// The real daemon is never ours, whatever folder it names: it is told apart by the file it keeps its state in.
const folderOf = (command: string): string | undefined => {
  if (!/\sdaemon run\s/.test(command) || isRealDaemon(command)) return undefined;
  const json = SPAWNED_BY.exec(command)?.[1];
  if (!json) return undefined;
  try {
    const { cwd } = JSON.parse(json) as { cwd?: unknown };
    return typeof cwd === "string" ? ISOLATED_PATH.exec(cwd)?.[1] : undefined;
  } catch {
    return undefined;
  }
};

const inOwnTmp = (folder: string): boolean => {
  const raw = tmpdir();
  const roots = [raw];
  try {
    roots.push(realpathSync(raw));
  } catch {
    roots.push(raw);
  }
  return roots.some((root) => folder.startsWith(`${root}/`));
};

const daemonsOf = (rows: Proc[]): Ours[] =>
  rows.flatMap((row) => {
    const folder = folderOf(row.command);
    return folder && inOwnTmp(folder) ? [{ row, folder }] : [];
  });

const environments = (candidates: Proc[]): { row: Proc; env: string }[] => {
  if (!candidates.length) return [];
  const listed = spawnSync("ps", ["eww", "-p", candidates.map((row) => row.pid).join(","), "-o", "pid=,command="], {
    encoding: "utf8",
    maxBuffer: 128 * 1024 * 1024,
  });
  return listed.stdout.split("\n").flatMap((line) => {
    const found = /^\s*(\d+)\s+(.*)$/.exec(line);
    const row = candidates.find((one) => one.pid === Number(found?.[1]));
    return row ? [{ row, env: found?.[2] ?? "" }] : [];
  });
};

// The server names no folder, so its environment is the only place that says which run it belongs to.
const serversOf = (rows: Proc[]): Ours[] =>
  environments(rows.filter((row) => row.command.includes(SERVER_FILE))).flatMap(({ row, env }) => {
    const config = CONFIG_DIR.exec(env)?.[1];
    const folder = config ? ISOLATED_PATH.exec(config)?.[1] : undefined;
    return folder && inOwnTmp(folder) ? [{ row, folder }] : [];
  });

const probesOf = (rows: Proc[]): Ours[] =>
  environments(rows.filter((row) => PROBE.every((part) => row.command.includes(part)))).flatMap(({ row, env }) => {
    const queue = QUEUE_DIR.exec(env)?.[1];
    const folder = queue ? PROBE_PATH.exec(queue)?.[1] : undefined;
    return folder && inOwnTmp(folder) ? [{ row, folder }] : [];
  });

const ownedBy = (rows: Proc[]): { daemons: Ours[]; servers: Ours[]; probes: Ours[] } => ({
  daemons: daemonsOf(rows),
  servers: serversOf(rows),
  probes: probesOf(rows),
});

const treeOf = (rows: Proc[], root: Proc): Proc[] => {
  const found: Proc[] = [];
  let level = [root];
  while (level.length) {
    const parents = new Set(level.map((one) => one.pid));
    level = rows.filter((one) => parents.has(one.ppid) && one.pid !== root.pid && !found.includes(one));
    found.push(...level);
  }
  return found;
};

const here = (row: Proc, rows: Proc[]): boolean =>
  rows.some((one) => one.pid === row.pid && one.started === row.started);

const signal = (victims: Proc[], how: NodeJS.Signals): void => {
  const rows = table();
  for (const row of victims) {
    if (isRealDaemon(row.command)) throw new Error(`Refusing to signal the real daemon, pid ${row.pid}`);
    if (!here(row, rows)) continue;
    try {
      process.kill(row.pid, how);
    } catch {
      continue;
    }
  }
};

const waitGone = (victims: Proc[], ms: number): boolean => {
  for (const end = Date.now() + ms; Date.now() < end; pause(150)) {
    const rows = table();
    if (!victims.some((row) => here(row, rows))) return true;
  }
  return !victims.some((row) => here(row, table()));
};

const terminate = (victims: Proc[]): boolean => {
  if (!victims.length) return true;
  signal(victims, "SIGTERM");
  if (waitGone(victims, 3000)) return true;
  signal(victims, "SIGKILL");
  return waitGone(victims, 3000);
};

const spareDirsOf = (victims: Proc[]): string[] =>
  victims.flatMap((row) => [...row.command.matchAll(SPARE_DIR)].map((one) => join(one[1] ?? "", one[2] ?? "")));

const forgetSpares = (victims: Proc[]): void => {
  const left = table();
  for (const dir of new Set(spareDirsOf(victims)))
    if (!left.some((row) => row.command.includes(`${dir}/`))) rmSync(dir, { recursive: true, force: true });
};

const readOwner = (folder: string): Owner | undefined => {
  try {
    const parsed = JSON.parse(readFileSync(join(folder, MARK), "utf8")) as Partial<Owner>;
    return typeof parsed.pid === "number" && typeof parsed.started === "string" ? (parsed as Owner) : undefined;
  } catch {
    return undefined;
  }
};

const quietFor = (folder: string): number => {
  const stat =
    statSync(join(folder, "server.log"), { throwIfNoEntry: false }) ?? statSync(folder, { throwIfNoEntry: false });
  return stat ? Date.now() - stat.mtimeMs : Infinity;
};

// A run on an older commit writes no owner, so its folder counts as alive until its server log has been quiet for 30 minutes.
const isLive = (folder: string, rows: Proc[]): boolean => {
  const owner = readOwner(folder);
  if (owner) return startOf(owner.pid, rows) === owner.started;
  return quietFor(folder) < QUIET_MS;
};

const naming = (folder: string, rows: Proc[]): Proc[] =>
  rows.filter((row) => row.pid !== process.pid && row.command.includes(folder));

const folders = (pattern: RegExp): string[] => {
  try {
    return readdirSync(tmpdir())
      .filter((name) => pattern.test(name))
      .map((name) => join(tmpdir(), name));
  } catch {
    return [];
  }
};

const megabytesOf = (paths: string[]): number => {
  if (!paths.length) return 0;
  const sized = spawnSync("du", ["-sk", ...paths], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  return sized.stdout.split("\n").reduce((sum, line) => sum + (Number(line.split("\t")[0]) || 0), 0) / 1024;
};

const census = (rows: Proc[], { daemons, servers, probes } = ownedBy(rows)): Census => {
  const members = [...daemons, ...servers, ...probes].flatMap(({ row }) => [row, ...treeOf(rows, row)]);
  const all = [...folders(ISOLATED), ...folders(PROFILE)];
  return {
    daemons: daemons.length,
    servers: servers.length,
    probes: probes.length,
    processes: new Set(members.map((row) => row.pid)).size,
    megabytes: members.reduce((sum, row) => sum + row.megabytes, 0),
    folders: all.length,
    folderMegabytes: megabytesOf(all),
  };
};

const sweep = ({ dry = false }: { dry?: boolean } = {}): Swept => {
  const rows = table();
  const owned = ownedBy(rows);
  const before = census(rows, owned);
  const stopped: number[] = [];
  const removed: string[] = [];
  const kept: string[] = [];
  const doomed: Proc[] = [];

  for (const { row, folder } of [...owned.daemons, ...owned.servers, ...owned.probes]) {
    if (existsSync(folder) && isLive(folder, rows)) {
      kept.push(`pid ${row.pid}`);
      continue;
    }
    doomed.push(row, ...treeOf(rows, row));
    stopped.push(row.pid);
  }

  const profiles: string[] = [];
  for (const folder of folders(PROFILE)) {
    const owner = readOwner(folder);
    const users = naming(folder, rows);
    const young = Date.now() - (statSync(folder, { throwIfNoEntry: false })?.mtimeMs ?? 0) < YOUNG_MS;
    const ownerRuns = !!owner && startOf(owner.pid, rows) === owner.started;
    if (ownerRuns || young || (users.length && !owner)) {
      kept.push(folder);
      continue;
    }
    doomed.push(...users);
    profiles.push(folder);
  }

  const dead = folders(ISOLATED).filter((folder) => {
    if (!isLive(folder, rows)) return true;
    kept.push(folder);
    return false;
  });

  if (dry) removed.push(...dead, ...profiles);
  else {
    const gone = terminate(doomed);
    if (gone) forgetSpares(doomed);
    for (const folder of [...dead, ...profiles]) {
      if (!gone && naming(folder, table()).length) continue;
      rmSync(folder, { recursive: true, force: true });
      removed.push(folder);
    }
  }

  return { before, after: dry ? before : census(table()), stopped, removed, kept };
};

const describe = (swept: Swept, dry: boolean): string => {
  const show = ({ daemons, servers, probes, processes, megabytes, folders: count, folderMegabytes }: Census): string =>
    `${daemons} daemons, ${servers} servers, ${probes} probes, ${processes} processes, ${Math.round(megabytes)} MB, ${count} folders, ${Math.round(folderMegabytes)} MB on disk`;
  const verbs = dry ? ["would stop", "would remove"] : ["stopped", "removed"];
  return [
    `${dry ? "would sweep" : "swept"} the leftovers of earlier checks`,
    `  before: ${show(swept.before)}`,
    ...(dry ? [] : [`  after:  ${show(swept.after)}`]),
    `  ${verbs[0]} ${swept.stopped.length} dead daemons, servers and probes with their children, ${verbs[1]} ${swept.removed.length} folders, left ${swept.kept.length} live ones alone`,
  ].join("\n");
};

let done: Swept | undefined;

const sweepOnce = (): Swept => {
  if (done) return done;
  done = sweep();
  if (done.stopped.length || done.removed.length) console.log(describe(done, false));
  return done;
};

const mark = (folder: string): void => {
  const owner: Owner = { pid: process.pid, started: startOf(process.pid) ?? "" };
  writeFileSync(join(folder, MARK), JSON.stringify(owner));
};

// The daemon outlives the run that started it, and its children outlive the daemon, so all of them are stopped here.
const stop = (home: string): boolean => {
  const rows = table();
  const real = existsSync(home) ? realpathSync(home) : home;
  const owned = ownedBy(rows);
  const victims = [...owned.daemons, ...owned.servers]
    .filter(({ folder }) => folder === home || folder === real)
    .flatMap(({ row }) => [row, ...treeOf(rows, row)]);
  const gone = terminate(victims);
  if (gone) forgetSpares(victims);
  return gone;
};

const removeWhenGone = (folder: string): void => {
  const users = naming(folder, table());
  if (users.length) terminate(users);
  if (!naming(folder, table()).length) rmSync(folder, { recursive: true, force: true });
};

const cleanups = new Set<() => void>();
let installed = false;

const runAll = (): void => {
  for (const cleanup of [...cleanups]) {
    cleanups.delete(cleanup);
    try {
      cleanup();
    } catch {
      continue;
    }
  }
};

const guard = (cleanup: () => void): (() => void) => {
  cleanups.add(cleanup);
  if (!installed) {
    installed = true;
    process.on("exit", runAll);
    const ends: [NodeJS.Signals, number][] = [
      ["SIGTERM", 15],
      ["SIGINT", 2],
      ["SIGHUP", 1],
    ];
    for (const [name, number] of ends)
      process.on(name, () => {
        runAll();
        process.exit(128 + number);
      });
  }
  return () => void cleanups.delete(cleanup);
};

export const Leftovers = { describe, guard, mark, removeWhenGone, stop, sweep, sweepOnce };
