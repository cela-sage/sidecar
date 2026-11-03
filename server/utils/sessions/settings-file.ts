import { existsSync, mkdirSync, readFileSync, realpathSync, renameSync, statSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import z from "zod";

const Settings = z.record(z.string(), z.unknown());

export type SettingsObject = z.infer<typeof Settings>;

const read = (path: string): SettingsObject =>
  existsSync(path) ? Settings.parse(JSON.parse(readFileSync(path, "utf8"))) : {};

// Renamed over the link's target, so a settings.json that links into Notes stays a link, and every other key keeps its place.
const update = (path: string, change: (settings: SettingsObject) => void): void => {
  const real = existsSync(path) ? realpathSync(path) : path;
  const settings = read(real);
  const before = JSON.stringify(settings);
  change(settings);
  if (JSON.stringify(settings) === before) return;
  mkdirSync(dirname(real), { recursive: true });
  const tmp = `${real}.${process.pid}.tmp`;
  writeFileSync(tmp, `${JSON.stringify(settings, undefined, 2)}\n`, {
    mode: existsSync(real) ? statSync(real).mode : 0o644,
  });
  renameSync(tmp, real);
};

const put = (settings: SettingsObject, key: string, value: unknown): void => {
  if (value) settings[key] = value;
  else delete settings[key];
};

export const SettingsFile = { put, read, update };
