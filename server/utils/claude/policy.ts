import z from "zod";
import { CLAUDE_HOLDS, Env } from "../../../lib/env.ts";
import { isLiveRoot } from "../../../lib/sidecar/paths.ts";
import { SettingsFile } from "../conversation/config/settings-file.ts";
import { claudeOrigin } from "./origin/find.ts";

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

// npm writes over the program that agents run on, while the others put each version beside the last.
/** Whether Sidecar may update it unasked, which it never does from a test copy, since that shares this Mac's Claude Code. */
const isAutomatic = (): boolean => isLiveRoot() && claudeOrigin().kind !== "other" && !isHeld();

export const ClaudePolicy = { channel, isAutomatic };
