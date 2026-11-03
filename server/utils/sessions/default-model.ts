import { join } from "node:path";
import { configRoot } from "../../../lib/sidecar/paths.ts";
import { SettingsFile } from "./settings-file.ts";

const userFile = (): string => join(configRoot(), "settings.json");

export interface Defaults {
  effortLevel?: unknown;
  model?: unknown;
  modelSettings?: unknown;
}

const restore = (model?: string): void =>
  SettingsFile.update(userFile(), (settings) => SettingsFile.put(settings, "model", model));

const held = (): Defaults => {
  const { effortLevel, model, modelSettings } = SettingsFile.read(userFile());
  return { effortLevel, model, modelSettings };
};

const putBack = ({ effortLevel, model, modelSettings }: Defaults): void =>
  SettingsFile.update(userFile(), (settings) => {
    SettingsFile.put(settings, "effortLevel", effortLevel);
    SettingsFile.put(settings, "model", model);
    SettingsFile.put(settings, "modelSettings", modelSettings);
  });

export const DefaultModel = { held, putBack, restore };
