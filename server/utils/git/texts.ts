import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { isFileAsync } from "../../../lib/files.ts";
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
  return (await isFileAsync(file)) ? { text: await readFile(file, "utf8") } : undefined;
};

export const Texts = { atSpec, onDisk };
