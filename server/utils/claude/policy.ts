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

const channel = (): string =>
  choices().find(({ autoUpdatesChannel }) => autoUpdatesChannel)?.autoUpdatesChannel ?? "latest";

const isHeld = (): boolean =>
  Env.claude.isHeld || choices().some(({ env }) => CLAUDE_HOLDS.some((name) => !!env[name]));

// Never from npm, which writes over the program agents run on, nor in a test copy, which shares this Mac's Claude Code.
const isAutomatic = (): boolean => isLiveRoot() && claudeOrigin().kind !== "other" && !isHeld();

export const ClaudePolicy = { channel, isAutomatic };
