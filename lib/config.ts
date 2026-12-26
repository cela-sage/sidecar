import { join } from "node:path";
import { upperFirst } from "es-toolkit";
import type { ProjectRow, Role } from "../shared/types/workstream/state.ts";
import { readTextSafe, writeAtomic } from "./file.ts";
import { errorText, isRecord } from "./text.ts";
import { Sidecar } from "./sidecar/paths.ts";

export interface AssistantSettings {
  agent?: string;
  project?: string;
}

export interface SeatSettings {
  line?: number;
  model?: string;
  effort?: string;
}

export type TeamSeat = Extract<Role, "AL" | "IC">;

export interface Settings {
  agents?: Partial<Record<Role, string>>;
  seats?: Partial<Record<Role | "raised", SeatSettings>>;
  teamSeats?: Record<string, Partial<Record<TeamSeat, SeatSettings>>>;
  allocationCeiling?: number;
  /** Where the user said their Claude Code is, when Sidecar could not find it. */
  claudeBinary?: string;
  designCheckout?: string;
  keepMacAwake?: boolean;
  macNotices?: boolean;
  /** Agents stopped by a limit or a lost connection go on by themselves. */
  resumesAgents?: boolean;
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

const isSettings = (value: unknown): value is Settings => isRecord(value);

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
  writeAtomic({ path: file(), text: `${JSON.stringify({ ...read(), ...patch }, undefined, 2)}\n` });
};

const user = (): string => read().user?.trim() || "the user";

const userAtStart = (): string => upperFirst(user());

export const SidecarConfig = { file, problem, read, user, userAtStart, write };
