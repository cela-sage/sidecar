import { existsSync, lstatSync, readdirSync, readlinkSync, realpathSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { createInterface } from "node:readline/promises";
import { fileURLToPath } from "node:url";
import { LaunchAgent } from "../../lib/sidecar/launch-agent.ts";
import { configRoot, Sidecar } from "../../lib/sidecar/paths.ts";
import { SidecarConfig } from "../../lib/sidecar/config.ts";
import { DesktopApp } from "../../tools/desktop.ts";

const ROOT = dirname(dirname(dirname(fileURLToPath(import.meta.url))));

const answer = async (question: string): Promise<string> => {
  if (!process.stdin.isTTY) return "";
  const prompt = createInterface({ input: process.stdin, output: process.stdout });
  const said = await prompt.question(question).catch(() => "");
  prompt.close();
  return said;
};

// The folder is the only place a user's projects and documents live, so it goes only on a yes, and a run with nobody to ask keeps it.
const removeData = async (): Promise<void> => {
  const folder = Sidecar.home();
  if (!existsSync(folder)) return;
  const names = (SidecarConfig.read().projects ?? []).map(({ name }) => name);
  const projects = names.length ? `your ${names.length} projects, ${names.join(", ")}, ` : "";
  const artifacts = existsSync(Sidecar.artifacts()) ? readdirSync(Sidecar.artifacts()).length : 0;
  const said = await answer(`Delete ${folder} too? It holds your settings, ${projects}and ${artifacts} documents, which nothing else keeps. [y/N] `);
  if (!/^y(es)?$/i.test(said.trim())) return console.log(`kept ${folder}`);
  rmSync(folder, { recursive: true, force: true });
  console.log(`deleted ${folder}`);
};

const pointsHere = (link: string): boolean => {
  if (!lstatSync(link, { throwIfNoEntry: false })?.isSymbolicLink()) return false;
  return existsSync(link) ? realpathSync(link) === realpathSync(ROOT) : readlinkSync(link) === ROOT;
};

// A checkout someone built by hand is theirs, so only what the install command put down goes.
const removeInstalled = (): void => {
  const link = join(configRoot(), "skills", "sidecar");
  if (pointsHere(link)) rmSync(link);
  const base = join(homedir(), ".sidecar");
  if (!ROOT.startsWith(`${base}/`)) return;
  rmSync(join(homedir(), ".local", "bin", "sidecar"), { force: true });
  rmSync(base, { recursive: true, force: true });
};

const run = async (): Promise<number> => {
  await LaunchAgent.remove();
  DesktopApp.remove();
  removeInstalled();
  await removeData();
  console.log("removed the sidecar");
  return 0;
};

export const UninstallCommand = { run };
