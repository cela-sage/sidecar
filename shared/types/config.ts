export type ConfigKind = "boolean" | "choice" | "text" | "number";

export type ConfigValue = boolean | string | number | string[];

export interface ConfigRow {
  key: string;
  label: string;
  description?: string;
  kind: ConfigKind;
  value: ConfigValue;
  options?: string[];
  isLocked: boolean;
}

export type ConfigList = { state: "read"; rows: ConfigRow[] } | { state: "offline" } | { state: "older" };

export type ConfigChange = { value: ConfigValue } | { deny: string };
