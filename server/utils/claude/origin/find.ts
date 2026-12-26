import { homedir } from "node:os";
import { join } from "node:path";
import { Host } from "../../../../lib/claude.ts";
import { isInside } from "../../../../lib/file.ts";

export interface HomebrewOrigin {
  kind: "homebrew";
  brew: string;
  cask: string;
}

export type ClaudeOrigin = HomebrewOrigin | { kind: "anthropic" | "other" };

const CASK = /^(.+)\/Caskroom\/([^/]+)\//;

export const claudeOrigin = (): ClaudeOrigin => {
  const program = Host.installed() ?? "";
  if (isInside(join(homedir(), ".local", "share", "claude"), program)) return { kind: "anthropic" };
  const [, prefix, cask] = CASK.exec(program) ?? [];
  return prefix && cask ? { kind: "homebrew", brew: join(prefix, "bin", "brew"), cask } : { kind: "other" };
};
