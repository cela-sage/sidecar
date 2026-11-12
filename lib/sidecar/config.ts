import { mkdirSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { ProjectRow, Role } from "../../shared/types/task.ts";
import { readTextSafe } from "../files.ts";
import { errorText } from "../text.ts";
import { Sidecar } from "./paths.ts";

export interface AssistantSettings {
  agent?: string;
  project?: string;
}

export interface SeatSettings {
  line?: number;
  model?: string;
  effort?: string;
}

export interface Settings {
  agents?: Partial<Record<Role, string>>;
  seats?: Partial<Record<Role, SeatSettings>>;
  allocationCeiling?: number;
  assistant?: AssistantSettings;
  projects?: ProjectRow[];
  searchModel?: SearchModelSetting;
  softCap?: Partial<Record<"IC" | "AL", number>>;
  user?: string;
}

export interface SearchModelSetting {
  name: string;
  dimensions: number;
  floor: number;
  queryPrefix?: string;
}

const file = (): string => join(Sidecar.home(), "config.json");

const parsed = (): unknown => JSON.parse(readTextSafe(file()) ?? "{}");

const isSettings = (value: unknown): value is Settings =>
  typeof value === "object" && !!value && !Array.isArray(value);

const read = (): Settings => {
  try {
    const value = parsed();
    return isSettings(value) ? value : {};
  } catch {
    return {};
  }
};

const problem = (): string | undefined => {
  try {
    return isSettings(parsed()) ? undefined : `${file()} holds no settings`;
  } catch (error) {
    return `${file()} is not valid JSON, ${errorText(error)}`;
  }
};

// A broken file reads as no settings, so writing over it would lose what it held, and the rename means a crash can never leave one.
const write = (patch: Settings): void => {
  const broken = problem();
  if (broken) throw new Error(`${broken}, so nothing was written to it`);
  mkdirSync(dirname(file()), { recursive: true });
  const next = `${file()}.next`;
  writeFileSync(next, `${JSON.stringify({ ...read(), ...patch }, null, 2)}\n`);
  renameSync(next, file());
};

const user = (): string => read().user?.trim() || "the user";

const userAtStart = (): string => user().replace(/^./, (first) => first.toUpperCase());

export const SidecarConfig = { file, problem, read, user, userAtStart, write };
