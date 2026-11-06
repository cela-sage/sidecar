import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { IsolatedServer } from "../server/isolated.ts";

export interface RelayBin {
  send: (args: string[], sender?: string) => string;
  started: string;
}

const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !name.startsWith("CLAUDE")));

const on = (real: IsolatedServer): RelayBin => {
  const started = join(real.home, "started");
  const fakes = join(real.home, "relay-bin");
  mkdirSync(fakes, { recursive: true });
  writeFileSync(join(fakes, "claude"), `#!/bin/sh\nfor last; do :; done\nprintf '%s' "$last" > "${started}"\necho 'started 12345678'\n`, {
    mode: 0o755,
  });
  return {
    started,
    send: (args, sender) =>
      execFileSync(join(real.root, "bin", "sidecar"), ["relay", ...args], {
        encoding: "utf8",
        env: {
          ...env,
          HOME: real.home,
          CLAUDE_CONFIG_DIR: real.config,
          PATH: `${fakes}:${process.env.PATH}`,
          ...(sender ? { CLAUDE_CODE_SESSION_ID: `${sender}-0000-4000-8000-000000000000` } : {}),
        },
      }),
  };
};

export const RelayBin = { on };
