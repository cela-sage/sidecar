import { existsSync } from "node:fs";
import { join } from "node:path";
import { pick } from "es-toolkit";
import z from "zod";
import { SidecarConfig } from "../../../lib/config.ts";
import { writeAtomic } from "../../../lib/file.ts";
import { SidecarServer } from "../../../lib/server/address.ts";
import { configRoot, Sidecar } from "../../../lib/sidecar/paths.ts";
import { errorText } from "../../../lib/text.ts";
import type { LiveSession } from "../../../shared/types/conversation/status.ts";
import { SettingsFile, type SettingsObject } from "../conversation/config/settings-file.ts";
import { jobStateOfKey } from "../conversation/list/jobs.ts";

const SOURCES = "--setting-sources";
// How Claude Code signs in, what an agent may touch and how long transcripts stay, none of which tells an agent how to work.
const KEPT = [
  "apiKeyHelper",
  "autoMode",
  "awsAuthRefresh",
  "awsCredentialExport",
  "cleanupPeriodDays",
  "customHeadersHelper",
  "disableAutoMode",
  "env",
  "forceLoginGatewayUrl",
  "forceLoginMethod",
  "forceLoginOrgUUID",
  "gcpAuthRefresh",
  "modelOverrides",
  "permissions",
  "processWrapper",
  "sandbox",
  "skipDangerousModePermissionPrompt",
  "useAutoModeDuringPlan",
  "worktree",
];

const Env = z.record(z.string(), z.unknown()).catch({});
const Flags = z.array(z.string()).catch([]);

const userFile = (): string => join(configRoot(), "settings.json");
const agentFile = (): string => join(Sidecar.home(), "agent-settings.json");

const isOn = (): boolean => SidecarConfig.read().globalConfig ?? false;

// The link outlives an update of the app, and a job wakes on the path it started with.
const plugin = (): string => {
  const link = join(configRoot(), "skills", "sidecar");
  return existsSync(link) ? link : Sidecar.root();
};

const keptOf = (path: string): SettingsObject => {
  try {
    return pick(SettingsFile.read(path), KEPT);
  } catch (error) {
    throw new Error(`${path} does not read, and every agent keeps its permission rules: ${errorText(error)}`, {
      cause: error,
    });
  }
};

const write = (): void => {
  const kept = keptOf(userFile());
  const settings = {
    ...kept,
    disableClaudeAiConnectors: true,
    env: { ...Env.parse(kept.env), CLAUDE_CODE_ADDITIONAL_DIRECTORIES_CLAUDE_MD: "1" },
    pluginConfigs: { "sidecar@inline": { options: { url: SidecarServer.url } } },
  };
  writeAtomic({ path: agentFile(), text: `${JSON.stringify(settings, undefined, 2)}\n`, mode: 0o600 });
};

const without = (): string[] => [SOURCES, "project,local", "--plugin-dir", plugin(), "--settings", agentFile()];

/** What starts an agent on its project's config and Sidecar's plugin alone. */
const startWithout = (): string[] => {
  write();
  return without();
};

const isWithout = (key: string): boolean => Flags.parse(jobStateOfKey(key)?.respawnFlags).includes(SOURCES);

/** A conversation with no seat that runs on the user's config is one they started themself, so it goes on with it. */
const isYours = ({ key, seat }: Pick<LiveSession, "key" | "seat">): boolean => !seat && !isWithout(key);

/** What makes a `claude` command see the config this conversation runs on. */
const flagsOf = (key: string): string[] => (isWithout(key) ? without() : []);

/** Claude Code reads the file only as an agent starts, so one that wakes finds today's permission rules in it. */
const renew = (key: string): void => {
  if (isWithout(key)) write();
};

export const GlobalConfig = { flagsOf, isOn, isWithout, isYours, renew, startWithout };
