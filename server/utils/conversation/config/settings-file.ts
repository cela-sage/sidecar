import { existsSync, readFileSync, realpathSync, statSync } from "node:fs";
import { join } from "node:path";
import { pickBy } from "es-toolkit";
import z from "zod";
import { writeAtomic } from "../../../../lib/file.ts";
import { configRoot } from "../../../../lib/sidecar/paths.ts";

const Settings = z.record(z.string(), z.unknown());

export type SettingsObject = z.infer<typeof Settings>;

/** What an organization sets for this machine, which wins over the user's own. */
const managed =
  process.platform === "darwin"
    ? "/Library/Application Support/ClaudeCode/managed-settings.json"
    : "/etc/claude-code/managed-settings.json";

const user = (): string => join(configRoot(), "settings.json");

const read = (path: string): SettingsObject =>
  existsSync(path) ? Settings.parse(JSON.parse(readFileSync(path, "utf8"))) : {};

// Renamed over the link's target, so a settings.json that links into Notes stays a link, and every other key keeps its place.
const update = (path: string, change: (settings: SettingsObject) => SettingsObject): void => {
  const real = existsSync(path) ? realpathSync(path) : path;
  const settings = read(real);
  const changed = change(settings);
  if (JSON.stringify(changed) === JSON.stringify(settings)) return;
  writeAtomic({
    path: real,
    text: `${JSON.stringify(changed, undefined, 2)}\n`,
    mode: existsSync(real) ? statSync(real).mode : 0o644,
  });
};

const merged = (settings: SettingsObject, changes: SettingsObject): SettingsObject =>
  pickBy({ ...settings, ...changes }, (value, key) => !Object.hasOwn(changes, key) || !!value);

export const SettingsFile = { managed, merged, read, update, user };
