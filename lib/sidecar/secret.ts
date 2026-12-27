import { randomBytes, timingSafeEqual } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { readTextSafe } from "../file.ts";
import { Sidecar } from "./paths.ts";

const HEADER = "x-sidecar-cli";
const SESSION = "x-sidecar-session";
const SHAPE = /^[0-9a-f]{64}$/;

// Made once and kept, and read from disk on every call, so a restart or a second process never holds a stale copy.
const read = (home = Sidecar.home()): string => {
  const path = join(home, "cli-secret");
  const held = readTextSafe(path)?.trim();
  if (held && SHAPE.test(held)) return held;
  mkdirSync(home, { recursive: true });
  writeFileSync(path, randomBytes(32).toString("hex"), { mode: 0o600 });
  return readTextSafe(path)?.trim() ?? "";
};

const matches = (given?: string): boolean => {
  const held = Buffer.from(read());
  const sent = Buffer.from(given ?? "");
  return held.length === sent.length && timingSafeEqual(held, sent);
};

export const CliSecret = { HEADER, SESSION, matches, read };
