import { execFileSync } from "node:child_process";
import { existsSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

export interface Stage {
  home: string;
  config: string;
  cwd: string;
  url: string;
  model: string;
  root: string;
  mode?: string;
}

const binary = (): string => process.env.CLAUDE_BIN ?? join(homedir(), ".local", "bin", "claude");

const stage = ({ config, cwd, url, mode = "dontAsk" }: Stage): void => {
  const [version] = execFileSync(binary(), ["--version"], { encoding: "utf8" }).split(" ");
  writeFileSync(
    join(config, ".claude.json"),
    JSON.stringify({
      hasCompletedOnboarding: true,
      lastOnboardingVersion: version,
      remoteControlAtStartup: false,
      projects: { [cwd]: { hasTrustDialogAccepted: true } },
    }),
  );
  writeFileSync(
    join(config, "settings.json"),
    JSON.stringify({
      pluginConfigs: { "sidecar@inline": { options: { url } } },
      permissions: { defaultMode: mode },
    }),
  );
};

// A run started from a Claude Code session inherits that session's plugin bin, and a bare sidecar there would reach the real server.
const pathWithoutSidecar = (): string =>
  (process.env.PATH ?? "")
    .split(":")
    .filter((folder) => !existsSync(join(folder, "sidecar")))
    .join(":");

// The server strips CLAUDE_* from what it starts and the mod writes under $HOME, so both are set here or a run leaks into the real folder.
const launcher = ({ home, config, model, root }: Stage): string =>
  [
    '[ "$1" = warm ] && exit 0',
    `export HOME="${home}" CLAUDE_CONFIG_DIR="${config}" ANTHROPIC_BASE_URL="${model}" ANTHROPIC_AUTH_TOKEN=sandbox`,
    `export BROWSER="${home}/bin/open" PATH="${home}/bin:${pathWithoutSidecar()}"`,
    // Turning traffic off also turns gates off, and with this one off a reminder has no id, which a real session's always does.
    "export CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC=1 CLAUDE_CODE_WHIMSICAL_ELEPHANT=1",
    `if [ "$1" = --bg ]; then shift; set -- --bg --plugin-dir "${root}" "$@"; fi`,
    `if [ "$1" = stop ] && [ -e "${home}/slow-stop" ]; then ( sleep 8; "${binary()}" stop "$2" ) > /dev/null 2>&1 & exit 0; fi`,
    `exec "${binary()}" "$@"`,
  ].join("\n");

export const RealClaude = { launcher, stage };
