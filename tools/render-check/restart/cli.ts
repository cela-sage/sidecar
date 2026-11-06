import { execFileSync, spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { IsolatedServer } from "../support/server/isolated.ts";
import { Report } from "../support/browser/page.ts";

const { check } = Report;

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const BROKEN = join(ROOT, "app", "pages", "zz-broken-on-purpose.vue");
const CRASHING = join(ROOT, "server", "plugins", "zz-crashes-on-purpose.ts");

if (statSync(join(ROOT, ".git")).isDirectory()) {
  console.error("This swaps the build folder of its own checkout, so run it from a worktree, never the shared checkout.");
  process.exit(1);
}

const port = await IsolatedServer.freePort();
const home = mkdtempSync(join(tmpdir(), "sidecar-cli-"));
const bin = join(home, "bin");
const loaded = join(home, "loaded");
mkdirSync(bin, { recursive: true });

// Stands in for launchd, so `sidecar restart` runs whole while no job reaches the user's login session.
const LAUNCHCTL = `#!/bin/sh
case "$1" in
  print) case "$2" in */*/*) [ -f "${loaded}" ] ;; *) exit 0 ;; esac ;;
  bootout) rm -f "${loaded}" ;;
  bootstrap|kickstart)
    touch "${loaded}"
    [ "$2" = -k ] && kill "$(cat "${home}/pid")" 2>/dev/null
    cd "${ROOT}"
    NITRO_HOST=localhost NITRO_PORT=${port} SIDECAR_ROOT="${ROOT}" nohup "${process.execPath}" .output/server/index.mjs >> "${home}/server.log" 2>&1 &
    echo $! > "${home}/pid"
    ;;
esac
`;
for (const [name, body] of [
  ["launchctl", LAUNCHCTL],
  ["claude", "#!/bin/sh\nexit 0\n"],
  ["osascript", "#!/bin/sh\nexit 0\n"],
] as const) {
  writeFileSync(join(bin, name), body, { mode: 0o755 });
  execFileSync(join(bin, name), ["print", "warm"]);
}

const env = {
  ...Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^(CLAUDE|SIDECAR|NITRO|NOTES_)/.test(key))),
  CLAUDE_BIN: join(bin, "claude"),
  CLAUDE_CONFIG_DIR: join(home, "config"),
  HOME: home,
  NOTES_ARTIFACTS: join(home, "artifacts"),
  PATH: `${bin}:${process.env.PATH}`,
  SIDECAR_URL: `http://sidecar.localhost:${port}`,
};

interface Ran {
  code?: number;
  out: string;
}

const sidecar = (command: string): Promise<Ran> =>
  new Promise((done) => {
    const child = spawn(join(ROOT, "bin", "sidecar"), [command], { env, stdio: ["ignore", "pipe", "pipe"] });
    let out = "";
    child.stdout.on("data", (data) => (out += data));
    child.stderr.on("data", (data) => (out += data));
    child.on("close", (code) => done({ code: code ?? undefined, out }));
  });

const answers = async (): Promise<boolean> =>
  !!(await fetch(`http://localhost:${port}/manifest.webmanifest`, { signal: AbortSignal.timeout(2000) }).catch(() => undefined))?.ok;

const pid = (): string => spawnSync("lsof", ["-nP", `-iTCP:${port}`, "-sTCP:LISTEN", "-t"], { encoding: "utf8" }).stdout.trim();

const watched = async (work: Promise<Ran>): Promise<Ran & { longestDown: number; upFor: number; wentDown: boolean }> => {
  let isDone = false;
  void work.then(() => (isDone = true));
  let longestDown = 0;
  let upFor = 0;
  let wentDown = false;
  let lastAnswer = Date.now();
  while (!isDone) {
    const isUp = await answers();
    const now = Date.now();
    if (isUp) {
      upFor += now - lastAnswer;
      lastAnswer = now;
    } else {
      wentDown = true;
      longestDown = Math.max(longestDown, now - lastAnswer);
    }
    await sleep(50);
  }
  return { ...(await work), longestDown, upFor, wentDown };
};

try {
  const started = await sidecar("start");
  check("sidecar start builds and comes up", started.code === 0 && (await answers()), started.out.trim().split("\n").at(-1));

  const before = pid();
  const swapped = await watched(sidecar("restart"));
  check("sidecar restart succeeds", swapped.code === 0, swapped.out.trim().split("\n").at(-1));
  check("the old server answers through the build", swapped.upFor > 3000, `up for ${swapped.upFor} ms of it`);
  check("the server goes down for a few seconds at most", swapped.wentDown && swapped.longestDown < 4000, `${swapped.longestDown} ms`);
  check("a new server runs", pid() !== before && (await answers()), pid());
  check(
    "no build folder is left beside it",
    !existsSync(join(ROOT, ".output-next")) && !existsSync(join(ROOT, ".output-old")),
  );

  const running = pid();
  writeFileSync(BROKEN, "<template><div></template>\n");
  const failing = await watched(sidecar("restart"));
  rmSync(BROKEN, { force: true });
  check("a failed build reports it", failing.code === 1 && failing.out.includes("the build failed"), failing.out.trim().split("\n").at(-1));
  check("a failed build never stops the server", !failing.wentDown, `down for ${failing.longestDown} ms`);
  check("the same server still runs", pid() === running && (await answers()), pid());

  const builtAt = (): number => statSync(join(ROOT, ".output", "nitro.json")).mtimeMs;
  const lastBuild = builtAt();
  writeFileSync(CRASHING, "export default (): void => {\n  if (process.env.NITRO_PORT) process.exit(1);\n};\n");
  const crashing = await watched(sidecar("restart"));
  rmSync(CRASHING, { force: true });
  check("a build that crashes at boot reports it", crashing.code === 1 && crashing.out.includes("did not come up"), `exit ${crashing.code}`);
  check("the build it replaced runs again", builtAt() === lastBuild && pid() !== running && (await answers()), pid());
  check("and says so", crashing.out.includes("runs again"), crashing.out.trim().split("\n").at(-1));
  check("the wait is bounded", crashing.longestDown < 40_000, `${crashing.longestDown} ms`);
  check("no old build is left beside it", !existsSync(join(ROOT, ".output-old")));

  const [one, two] = await Promise.all([sidecar("restart"), sidecar("restart")]);
  check("two restarts at once both succeed", one?.code === 0 && two?.code === 0, `${one?.code} ${two?.code}`);
  check("one of them says that it waited", [one, two].filter((ran) => ran?.out.includes("waited")).length === 1);
  check("the server is up after them", await answers());
} finally {
  rmSync(BROKEN, { force: true });
  rmSync(CRASHING, { force: true });
  await sidecar("stop");
  rmSync(home, { recursive: true, force: true });
}
Report.finish();
