import { lstatSync, mkdirSync, readlinkSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { Desktop } from "../desktop.ts";
import { readTextSafe } from "../file.ts";
import { configRoot } from "./paths.ts";

const MARK = "# written by Sidecar";

const plugin = (): string => join(configRoot(), "skills", "sidecar");

const command = (): string => join(homedir(), ".local", "bin", "sidecar");

const target = (): string | undefined =>
  lstatSync(plugin(), { throwIfNoEntry: false })?.isSymbolicLink() ? readlinkSync(plugin()) : undefined;

// A link into a checkout is someone working on Sidecar, so only a missing link or one into an app moves.
const layPlugin = (wanted: string): void => {
  const link = plugin();
  const held = target();
  const isHeld = !!lstatSync(link, { throwIfNoEntry: false });
  if (held === wanted || (isHeld && !(held && Desktop.isInApp(held)))) return;
  rmSync(link, { force: true });
  mkdirSync(dirname(link), { recursive: true });
  symlinkSync(wanted, link);
};

const layCommand = (): void => {
  const file = command();
  const wanted = `#!/bin/sh\n${MARK}\nexec "${join(plugin(), "bin", "sidecar")}" "$@"\n`;
  const had = readTextSafe(file);
  if (had === wanted || (had && !had.includes(MARK))) return;
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, wanted, { mode: 0o755 });
};

const lay = (wanted: string): void => {
  layPlugin(wanted);
  layCommand();
};

const remove = (): void => {
  if (target()) rmSync(plugin());
  if (readTextSafe(command())?.includes(MARK)) rmSync(command());
};

export const SidecarLinks = { lay, remove, target };
