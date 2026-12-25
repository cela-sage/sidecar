import { homedir } from "node:os";
import { join } from "node:path";
import z from "zod";
import { Host } from "../../../lib/claude.ts";
import { CLAUDE_HOLDS, Env } from "../../../lib/env.ts";
import { isInside } from "../../../lib/file.ts";
import { isLiveRoot } from "../../../lib/sidecar/paths.ts";
import { SettingsFile } from "../conversation/config/settings-file.ts";

const Choices = z.object({
  autoUpdatesChannel: z.enum(["latest", "stable"]).optional().catch(undefined),
  env: z.record(z.string(), z.unknown()).catch({}),
});
type Choices = z.infer<typeof Choices>;

const choices = (): Choices[] =>
  [SettingsFile.managed, SettingsFile.user()].map((path) => Choices.parse(SettingsFile.read(path)));

/** The channel Claude Code's own updates follow, an organization's choice before the user's. */
const channel = (): string =>
  choices().find(({ autoUpdatesChannel }) => autoUpdatesChannel)?.autoUpdatesChannel ?? "latest";

const isHeld = (): boolean =>
  Env.claude.isHeld || choices().some(({ env }) => CLAUDE_HOLDS.some((name) => !!env[name]));

// npm and Homebrew write over the program that agents run on, while Anthropic's installer puts each version beside the last.
const isNative = (): boolean => {
  const binary = Host.installed();
  return !!binary && isInside(join(homedir(), ".local", "share", "claude"), binary);
};

/** Whether Sidecar may update it unasked, which it never does from a test copy, since that shares this Mac's Claude Code. */
const isAutomatic = (): boolean => isLiveRoot() && isNative() && !isHeld();

export const ClaudePolicy = { channel, isAutomatic };
