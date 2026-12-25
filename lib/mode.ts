import { join } from "node:path";
import { Command } from "./command.ts";
import { readTextSafe } from "./file.ts";
import { configRoot } from "./sidecar/paths.ts";

const FORGETS_MS = 5000;

/** Mode's own command drops what it keeps of a conversation, where the plugin is installed. */
const forget = async (key: string): Promise<void> => {
  const root = readTextSafe(join(configRoot(), "mode", "plugin-root"))?.trim();
  if (root) await Command.run([join(root, "bin", "mode"), "--session", key, "forget"], { timeoutMs: FORGETS_MS });
};

export const Mode = { forget };
