#!/usr/bin/env -S node --experimental-strip-types
import { errorText } from "../../lib/text.ts";
import { receiptsOf } from "../utils/conversation/turn/receipts.ts";
import { buildStore } from "../utils/version/build.ts";
import { VersionRead, type RangeAsk, type VersionAsk } from "../utils/version/read.ts";
import { restoreVersion } from "../utils/version/restore.ts";
import { VersionStore, type StoreIndex } from "../utils/version/store.ts";

const KEEPS = 20;
const USAGE =
  "usage: versions <build|list|show|diff|pair|restore|receipts|prune> <key> [--path P] [--turn N] [--from N] [--to N|head|next] [--keep N]";

const arg = (name: string): string | undefined => {
  const at = process.argv.indexOf(`--${name}`);
  return at > 0 ? process.argv[at + 1] : undefined;
};

const need = (name: string): string => {
  const value = arg(name);
  if (!value) throw new Error(`--${name} is required`);
  return value;
};

const keeps = (): number => {
  const asked = Number(arg("keep"));
  return Number.isFinite(asked) ? asked : KEEPS;
};

const at = (index: StoreIndex): VersionAsk => ({ index, path: need("path"), turn: Number(need("turn")) });

const range = (index: StoreIndex): RangeAsk => {
  const to = arg("to") || "head";
  return {
    index,
    path: need("path"),
    from: Number(need("from")),
    to: to === "head" || to === "next" ? to : Number(to) || 0,
  };
};

const list = (index: StoreIndex): unknown => VersionRead.list({ index, path: arg("path") });

const COMMANDS: Record<string, (index: StoreIndex) => unknown> = {
  build: list,
  diff: (index) => VersionRead.diff(range(index)),
  list,
  pair: (index) => VersionRead.pair(range(index)),
  restore: (index) =>
    VersionStore.locked(index.key, () => restoreVersion({ ...at(index), force: process.argv.includes("--force") })),
  show: (index) => VersionRead.content(at(index)),
};

const answer = (): unknown => {
  const [name = "", key] = process.argv.slice(2);
  if (name === "prune") return VersionStore.prune(keeps());
  if (!key || key.startsWith("--")) throw new Error(USAGE);
  if (name === "receipts") return receiptsOf({ key });
  const command = COMMANDS[name];
  if (!command) throw new Error(name ? `unknown command ${name}` : USAGE);
  return command(VersionStore.locked(key, () => buildStore(key)));
};

try {
  process.stdout.write(JSON.stringify(answer()));
} catch (error) {
  process.stderr.write(errorText(error));
  process.exitCode = 1;
}
