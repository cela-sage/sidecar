import { SettingsFile } from "../conversation/config/settings-file.ts";

export interface Defaults {
  effortLevel?: unknown;
  model?: unknown;
  modelSettings?: unknown;
}

const held = (): Defaults => {
  const { effortLevel, model, modelSettings } = SettingsFile.read(SettingsFile.user());
  return { effortLevel, model, modelSettings };
};

const putBack = ({ effortLevel, model, modelSettings }: Defaults): void =>
  SettingsFile.update(SettingsFile.user(), (settings) =>
    SettingsFile.merged(settings, { effortLevel, model, modelSettings }),
  );

export const DefaultModel = { held, putBack };
