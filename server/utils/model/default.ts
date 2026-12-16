import { join } from "node:path";
import { configRoot } from "../../../lib/sidecar/paths.ts";
import { SettingsFile } from "../conversation/config/settings-file.ts";

const userFile = (): string => join(configRoot(), "settings.json");

export interface Defaults {
  effortLevel?: unknown;
  model?: unknown;
  modelSettings?: unknown;
}

const held = (): Defaults => {
  const { effortLevel, model, modelSettings } = SettingsFile.read(userFile());
  return { effortLevel, model, modelSettings };
};

const putBack = ({ effortLevel, model, modelSettings }: Defaults): void =>
  SettingsFile.update(userFile(), (settings) => SettingsFile.merged(settings, { effortLevel, model, modelSettings }));

export const DefaultModel = { held, putBack };
