import { readFileSync, realpathSync, renameSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import z from "zod";
import { configRoot } from "../../../lib/sidecar/paths.ts";

const Settings = z.record(z.string(), z.unknown());

// Renamed over the link's target, so a settings.json that links into Notes stays a link, and every other key keeps its place.
const restore = (model?: string): void => {
  const real = realpathSync(join(configRoot(), "settings.json"));
  const settings = Settings.parse(JSON.parse(readFileSync(real, "utf8")));
  if (settings.model === model) return;
  if (model) settings.model = model;
  else delete settings.model;
  const tmp = `${real}.${process.pid}.tmp`;
  writeFileSync(tmp, `${JSON.stringify(settings, undefined, 2)}\n`, { mode: statSync(real).mode });
  renameSync(tmp, real);
};

export const DefaultModel = { restore };
