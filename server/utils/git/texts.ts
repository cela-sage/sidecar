import { readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import { Exec } from "./exec.ts";

export interface GitContent {
  text: string;
}

const atSpec = async (root: string, spec: string): Promise<GitContent | undefined> => {
  const shown = await Exec.ask({ args: ["-C", root, "show", spec] });
  return shown.isOk ? { text: shown.stdout } : undefined;
};

const onDisk = async (root: string, path: string): Promise<GitContent | undefined> => {
  const file = join(root, path);
  const isFile = await stat(file)
    .then((one) => one.isFile())
    .catch(() => false);
  return isFile ? { text: await readFile(file, "utf8") } : undefined;
};

export const Texts = { atSpec, onDisk };
