import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import z from "zod";
import { readTextSafe } from "../../../lib/files.ts";
import { Sidecar } from "../../../lib/sidecar/paths.ts";

const Stored = z.record(z.string(), z.number());

const file = (): string => join(Sidecar.home(), "notices-hidden.json");

const all = (): Record<string, number> => {
  try {
    return Stored.parse(JSON.parse(readTextSafe(file()) ?? "{}"));
  } catch {
    return {};
  }
};

const write = (stored: Record<string, number>): void => {
  mkdirSync(dirname(file()), { recursive: true });
  writeFileSync(file(), `${JSON.stringify(stored, undefined, 2)}\n`);
};

const mark = (ids: string[]): void => {
  const at = Date.now();
  write({ ...all(), ...Object.fromEntries(ids.map((id) => [id, at])) });
};

const clear = (ids: string[]): void => {
  write(Object.fromEntries(Object.entries(all()).filter(([id]) => !ids.includes(id))));
};

export const NoticeHidden = { all, clear, mark };
