import { spawnSync } from "node:child_process";
import { claudeBinary, sessionEnv } from "../server/utils/sessions/jobs.ts";

const BLOCKED = `Claude Code did not load the sidecar's mod, so agents here cannot reach each other and each message would wait 60 s and fail. A setting does this: disableAllHooks in your own settings.json, or an admin's managed settings with allowManagedHooksOnly, allowManagedModsOnly or a marketplace allowlist without skills-dir. Remove your own, or ask your admin, or sign in with a Pro, Max or Ultra login, then run sidecar setup again.`;

// /sidecar is the mod's own command, so with the mod loaded this answers with no model request, and only without it do the words reach the model.
const isLoaded = (): boolean =>
  spawnSync(claudeBinary(), ["-p", "/sidecar help"], { encoding: "utf8", env: sessionEnv(), timeout: 60_000 }).stdout?.startsWith("sidecar: usage") ?? false;

const tell = (): void => {
  if (!isLoaded()) console.error(BLOCKED);
};

export const ModCheck = { tell };
