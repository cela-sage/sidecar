import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import z from "zod";
import { readTextSafe } from "../../../lib/files.ts";
import { Sidecar } from "../../../lib/sidecar/paths.ts";
import { Notices } from "../../../shared/utils/notices.ts";

const Stored = z.record(z.string(), z.number());

const file = (): string => join(Sidecar.home(), "notices-read.json");

const all = (): Record<string, number> => {
  try {
    return Stored.parse(JSON.parse(readTextSafe(file()) ?? "{}"));
  } catch {
    return {};
  }
};

const mark = (ids: string[]): void => {
  const at = Date.now();
  mkdirSync(dirname(file()), { recursive: true });
  writeFileSync(
    file(),
    `${JSON.stringify({ ...all(), ...Object.fromEntries(ids.map((id) => [id, at])) }, undefined, 2)}\n`,
  );
};

const raises = (): Set<string> => new Set(Object.keys(all()).flatMap((id) => Notices.postOf(id) ?? []));

export const NoticeRead = { all, mark, raises };
