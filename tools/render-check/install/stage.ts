import { execFile, execFileSync, spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Leftovers } from "../support/runs/leftovers.ts";

export interface Ran {
  code: number;
  out: string;
}

export interface RunOptions {
  cwd?: string;
  env?: Record<string, string>;
}

export interface InstallStage {
  home: string;
  project: string;
  config: string;
  app: string;
  sidecar: string;
  loopback: string;
  url: string;
  run: (command: string, args: string[], options?: RunOptions) => Promise<Ran>;
  sh: (line: string, options?: RunOptions) => Promise<Ran>;
  publish: (tarball: string) => void;
  gh: {
    isLoggedIn: () => boolean;
    login: () => void;
    isInstalled: (isInstalled: boolean) => void;
    calls: () => string;
  };
  trust: (folder: string) => void;
  close: () => void;
}

export interface StageOptions {
  modelUrl: string;
  port: number;
}

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "..", "..", "..");
const CLAUDE = process.env.CLAUDE_BIN ?? join(homedir(), ".local", "bin", "claude");
const GH_FOLDER = "gh_2.103.3_macOS_arm64";

const start = ({ modelUrl, port }: StageOptions): InstallStage => {
  const home = realpathSync(mkdtempSync(join(tmpdir(), "sidecar-install-")));
  Leftovers.mark(home);
  const fake = join(home, "fake");
  const offered = join(home, "offered");
  const project = join(home, "code", "first-project");
  const config = join(home, ".claude");
  const localBin = join(home, ".local", "bin");
  const url = `http://sidecar.localhost:${port}`;
  const ghCalls = join(home, "gh-calls");
  const ghLogin = join(home, "gh-login");
  const asset = join(home, "release.tgz");
  for (const folder of [fake, offered, project, config, localBin]) mkdirSync(folder, { recursive: true });

  const script = (path: string, body: string): void => {
    writeFileSync(path, `#!/bin/sh\n${body}\n`, { mode: 0o755 });
  };

  const onboarding = (trusted: string[]): void => {
    const [version = ""] = execFileSync(CLAUDE, ["--version"], { encoding: "utf8" }).split(" ");
    writeFileSync(
      join(home, ".claude.json"),
      JSON.stringify({
        hasCompletedOnboarding: true,
        lastOnboardingVersion: version,
        remoteControlAtStartup: false,
        projects: Object.fromEntries(trusted.map((folder) => [folder, { hasTrustDialogAccepted: true }])),
      }),
    );
  };
  onboarding([]);
  writeFileSync(
    join(config, "settings.json"),
    JSON.stringify({
      pluginConfigs: { "sidecar@skills-dir": { options: { url } } },
      permissions: { defaultMode: "auto" },
    }),
  );

  script(
    join(localBin, "claude"),
    [
      `export ANTHROPIC_BASE_URL="${modelUrl}" ANTHROPIC_AUTH_TOKEN=sandbox CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC=1`,
      `export SIDECAR_URL="${url}" BROWSER="${join(fake, "open")}"`,
      `exec "${CLAUDE}" "$@"`,
    ].join("\n"),
  );
  script(join(fake, "launchctl"), `exec "${process.execPath}" "${join(HERE, "launchd.ts")}" "$@"`);
  script(join(fake, "open"), `echo "$@" >> "${join(home, "opened")}"`);
  script(join(fake, "osascript"), "exit 0");
  script(join(fake, "security"), "exit 44");

  const ghBody = [
    `echo "$*" >> "${ghCalls}"`,
    'case "$1 $2" in',
    `  "auth status") [ -e "${ghLogin}" ] ;;`,
    `  "auth login") : > "${ghLogin}"; mkdir -p "\${GH_CONFIG_DIR:-$HOME/.config/gh}"; : > "\${GH_CONFIG_DIR:-$HOME/.config/gh}/hosts.yml" ;;`,
    `  "auth logout") rm -f "${ghLogin}" ;;`,
    `  "release list") [ -e "${ghLogin}" ] || { echo "To get started with GitHub CLI, please run: gh auth login" >&2; exit 4; }; echo v0.0.0-stage ;;`,
    `  "release download") [ -e "${ghLogin}" ] || { echo "To get started with GitHub CLI, please run: gh auth login" >&2; exit 4; }; case "$3" in --*) echo "release not found" >&2; exit 1 ;; esac; cat "${asset}" ;;`,
    "esac",
  ].join("\n");

  const zipFolder = join(home, "gh-zip");
  mkdirSync(join(zipFolder, GH_FOLDER, "bin"), { recursive: true });
  script(join(zipFolder, GH_FOLDER, "bin", "gh"), ghBody);
  const zip = join(home, "gh.zip");
  execFileSync("zip", ["-qr", zip, GH_FOLDER], { cwd: zipFolder });
  script(
    join(fake, "curl"),
    [`while [ $# -gt 0 ]; do [ "$1" = -o ] && { shift; out=$1; }; shift; done`, `cp "${zip}" "$out"`].join("\n"),
  );

  const ghOnPath = join(fake, "gh");

  const env: Record<string, string> = {
    HOME: home,
    USER: process.env.USER ?? "",
    TMPDIR: tmpdir(),
    SHELL: "/bin/zsh",
    PATH: `${fake}:${localBin}:/usr/bin:/bin:/usr/sbin:/sbin`,
    SIDECAR_URL: url,
  };

  // Never a sync spawn, because the stub model answers from this process and a blocked loop would hang whatever asks it.
  const run = (command: string, args: string[], { cwd = project, env: extra }: RunOptions = {}): Promise<Ran> =>
    new Promise((done) => {
      execFile(command, args, { cwd, env: { ...env, ...extra }, timeout: 240_000, maxBuffer: 16 * 1024 * 1024 }, (error, stdout, stderr) => {
        const code = !error ? 0 : typeof error.code === "number" ? error.code : 1;
        done({ code, out: `${stdout}${stderr}${code && !stderr ? String(error) : ""}` });
      });
    });

  let isClosed = false;
  const close = (): void => {
    if (isClosed) return;
    isClosed = true;
    const pidFile = join(home, ".launchd-pid");
    if (existsSync(pidFile)) spawnSync(join(fake, "launchctl"), ["bootout", "gui/0/local.sidecar.server"], { env });
    Leftovers.stop(home);
    Leftovers.removeWhenGone(home);
  };

  return {
    home,
    project,
    config,
    app: join(home, ".sidecar", "app"),
    sidecar: join(localBin, "sidecar"),
    loopback: `http://localhost:${port}`,
    url,
    run,
    sh: (line, options) => run("/bin/sh", ["-c", line], options),
    publish: (tarball) => copyFileSync(tarball, asset),
    gh: {
      isLoggedIn: () => existsSync(ghLogin),
      login: () => writeFileSync(ghLogin, ""),
      isInstalled: (isInstalled) => {
        rmSync(ghOnPath, { force: true });
        if (isInstalled) script(ghOnPath, ghBody);
      },
      calls: () => (existsSync(ghCalls) ? execFileSync("cat", [ghCalls], { encoding: "utf8" }) : ""),
    },
    trust: (folder) => onboarding([folder]),
    close,
  };
};

export const InstallStage = { root: ROOT, start };
