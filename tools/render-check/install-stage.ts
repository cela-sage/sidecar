import { execFileSync, spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Leftovers } from "./leftovers.ts";

export interface Ran {
  code: number;
  out: string;
}

export interface RunOptions {
  cwd?: string;
  input?: string;
  env?: Record<string, string>;
}

export interface InstallStage {
  home: string;
  project: string;
  config: string;
  app: string;
  sidecar: string;
  loopback: string;
  managed: string;
  url: string;
  run: (command: string, args: string[], options?: RunOptions) => Ran;
  sh: (line: string, options?: RunOptions) => Ran;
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
const ROOT = resolve(HERE, "..", "..");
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
  const managed = join(home, "managed-settings.json");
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
      `[ -e "${managed}" ] && export CLAUDE_CODE_MANAGED_SETTINGS_PATH="${managed}"`,
      `exec "${CLAUDE}" "$@"`,
    ].join("\n"),
  );
  script(join(fake, "launchctl"), `exec "${process.execPath}" "${join(HERE, "install-launchd.ts")}" "$@"`);
  script(join(fake, "open"), `echo "$@" >> "${join(home, "opened")}"`);
  script(join(fake, "osascript"), "exit 0");
  script(join(fake, "security"), "exit 44");

  const ghBody = [
    `echo "$*" >> "${ghCalls}"`,
    'case "$1 $2" in',
    `  "auth status") [ -e "${ghLogin}" ] ;;`,
    `  "auth login") : > "${ghLogin}" ;;`,
    `  "auth logout") rm -f "${ghLogin}" ;;`,
    `  "release download") [ -e "${ghLogin}" ] || { echo "To get started with GitHub CLI, please run: gh auth login" >&2; exit 4; }; cat "${asset}" ;;`,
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

  const run = (command: string, args: string[], { cwd = project, input, env: extra }: RunOptions = {}): Ran => {
    const ran = spawnSync(command, args, {
      cwd,
      encoding: "utf8",
      env: { ...env, ...extra },
      timeout: 240_000,
      ...(input ? { input } : { stdio: ["ignore", "pipe", "pipe"] as const }),
    });
    return { code: ran.status ?? 1, out: `${ran.stdout ?? ""}${ran.stderr ?? ""}${ran.error ? String(ran.error) : ""}` };
  };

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
    managed,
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
