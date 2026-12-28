import { mapKeys } from "es-toolkit";
import { PressButtons, type PressValues } from "../../../shared/utils/press/index.ts";
import type { ShellStarting } from "./process.ts";

const PREFIX = "SIDECAR_";

// The user's words go in as variables, so nothing they type is ever read as a part of the command.
const of = (command: string, values: PressValues = {}): Pick<ShellStarting, "command" | "env"> => ({
  command: PressButtons.rename(command, (name) => (name in values ? `${PREFIX}${name}` : name)),
  env: mapKeys(values, (_value, name) => `${PREFIX}${name}`),
});

export const ShellValues = { of };
