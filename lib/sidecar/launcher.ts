import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Desktop } from "./desktop.ts";
import { Sidecar } from "./paths.ts";

const NAME = `${Desktop.name} Server`;
const SOURCE = join(dirname(fileURLToPath(import.meta.url)), "launcher", "main.c");

const bundle = (): string => join(Sidecar.home(), `${NAME}.app`);
const program = (): string => join(bundle(), "Contents", "MacOS", NAME);
const succeeds = (command: string, args: string[]): boolean => spawnSync(command, args, { stdio: "ignore" }).status === 0;

const isFresh = (): boolean =>
  existsSync(program()) &&
  statSync(program()).mtimeMs >= statSync(SOURCE).mtimeMs &&
  succeeds("codesign", ["--verify", bundle()]);

// macOS takes code nested in Sidecar.app for Sidecar.app, whose signature changes every build, so this helper stands alone.
const ensure = (icon: string): string | undefined => {
  if (isFresh()) return program();
  const contents = join(bundle(), "Contents");
  mkdirSync(join(contents, "MacOS"), { recursive: true });
  mkdirSync(join(contents, "Resources"), { recursive: true });
  if (!succeeds("clang", ["-O2", "-o", program(), SOURCE])) return undefined;
  if (existsSync(icon)) cpSync(icon, join(contents, "Resources", "icon.icns"));
  const info = spawnSync("plutil", ["-convert", "xml1", "-o", "-", "-"], {
    encoding: "utf8",
    input: JSON.stringify({
      CFBundleDisplayName: Desktop.name,
      CFBundleExecutable: NAME,
      CFBundleIconFile: "icon",
      CFBundleIdentifier: "local.sidecar.server",
      CFBundleName: Desktop.name,
      CFBundlePackageType: "APPL",
      LSBackgroundOnly: true,
    }),
  });
  writeFileSync(join(contents, "Info.plist"), info.stdout);
  return succeeds("codesign", ["--force", "--sign", "-", bundle()]) ? program() : undefined;
};

export const Launcher = { bundle, ensure };
